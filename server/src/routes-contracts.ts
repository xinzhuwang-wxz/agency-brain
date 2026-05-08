/**
 * Contract document endpoints (M4 — hackathon-scope local storage).
 *
 *   POST   /api/contract-docs/upload   multipart upload + PDF text extract
 *   GET    /api/contract-docs          list
 *   GET    /api/contract-docs/:id      detail (with latest scan if any)
 *   POST   /api/contract-docs/:id/scan SSE stream of risk clauses
 *
 * No S3, no presign — bytes are dropped under /tmp/agency-brain-uploads/
 * and the extracted text + path are stored in contract_docs. Files-pack
 * S3 wiring is M5+.
 */
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";

import { query, queryOne } from "./db.js";
import { scanContractStream, type RiskClause } from "./contract-scan.js";

const UPLOAD_DIR = join(tmpdir(), "agency-brain-uploads");

// pdf-parse triggers a side-effect file read at module load (looks for a
// bundled test PDF), so we import the inner module directly.
async function extractPdfText(buf: Buffer): Promise<{ text: string; pages: number }> {
  // @ts-expect-error - pdf-parse has no types for the inner path
  const mod = await import("pdf-parse/lib/pdf-parse.js");
  const fn = (mod.default ?? mod) as (b: Buffer) => Promise<{ text: string; numpages: number }>;
  const r = await fn(buf);
  return { text: r.text ?? "", pages: r.numpages ?? 0 };
}

export const contractsApi = new Hono();

// ----------------------------------------------------------------- list
contractsApi.get("/contract-docs", async (c) => {
  const orgId = c.var.orgId;
  const items = await query(
    `SELECT id, title, page_count, status::text AS status,
            file_size_bytes, created_at, scanned_at,
            (SELECT overall_risk::text FROM contract_scans
               WHERE doc_id = contract_docs.id
               ORDER BY scanned_at DESC LIMIT 1) AS overall_risk,
            (SELECT jsonb_array_length(clauses) FROM contract_scans
               WHERE doc_id = contract_docs.id
               ORDER BY scanned_at DESC LIMIT 1) AS clause_count
       FROM contract_docs
       WHERE org_id = $1
       ORDER BY created_at DESC`,
    [orgId],
  );
  return c.json({ items });
});

// ----------------------------------------------------------------- detail
contractsApi.get("/contract-docs/:id", async (c) => {
  const orgId = c.var.orgId;
  const id = c.req.param("id");
  const doc = await queryOne(
    `SELECT id, title, page_count, status::text AS status,
            file_size_bytes, created_at, scanned_at,
            extracted_text
       FROM contract_docs WHERE id = $1 AND org_id = $2`,
    [id, orgId],
  );
  if (!doc) return c.json({ error: "not_found" }, 404);
  const scan = await queryOne(
    `SELECT id, scanned_at, model, overall_risk::text AS overall_risk, clauses
       FROM contract_scans
       WHERE doc_id = $1
       ORDER BY scanned_at DESC LIMIT 1`,
    [id],
  );
  return c.json({ doc, latest_scan: scan });
});

// ----------------------------------------------------------------- upload

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB plenty for contract PDFs

contractsApi.post("/contract-docs/upload", async (c) => {
  const orgId = c.var.orgId;
  const body = await c.req.parseBody();
  const file = body.file;
  const titleRaw = body.title;
  const title = typeof titleRaw === "string" ? titleRaw.trim() || null : null;

  if (!(file instanceof File)) {
    return c.json({ error: "file_required", note: "upload as form-data field 'file'" }, 422);
  }
  if (file.size > MAX_BYTES) {
    return c.json({ error: "file_too_large", limit_bytes: MAX_BYTES }, 413);
  }
  if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
    return c.json({ error: "pdf_only" }, 415);
  }

  const buf = Buffer.from(await file.arrayBuffer());
  let text = "";
  let pages = 0;
  try {
    const r = await extractPdfText(buf);
    text = r.text;
    pages = r.pages;
  } catch (err) {
    return c.json(
      {
        error: "pdf_parse_failed",
        message: err instanceof Error ? err.message : String(err),
      },
      422,
    );
  }
  if (text.trim().length < 30) {
    return c.json(
      {
        error: "scanned_pdf_unsupported",
        note: "M4 仅支持文本型 PDF；扫描件需 OCR（M5+）",
      },
      422,
    );
  }

  await mkdir(UPLOAD_DIR, { recursive: true });
  const filename = `${randomUUID()}.pdf`;
  const localPath = join(UPLOAD_DIR, filename);
  await writeFile(localPath, buf);

  const row = await queryOne<{ id: string }>(
    `INSERT INTO contract_docs (
        org_id, file_id, title, page_count, status,
        extracted_text, local_path, file_size_bytes
      ) VALUES ($1, NULL, $2, $3, 'uploaded', $4, $5, $6)
      RETURNING id`,
    [orgId, title ?? file.name.replace(/\.pdf$/i, ""), pages, text, localPath, file.size],
  );
  return c.json(
    {
      id: row!.id,
      title: title ?? file.name,
      page_count: pages,
      file_size_bytes: file.size,
      preview: text.slice(0, 280),
    },
    201,
  );
});

// ----------------------------------------------------------------- scan (SSE)

contractsApi.post("/contract-docs/:id/scan", async (c) => {
  const orgId = c.var.orgId;
  const id = c.req.param("id");
  const accept = c.req.header("accept") ?? "";
  const useStream = accept.includes("text/event-stream");

  const doc = await queryOne<{ extracted_text: string | null }>(
    `SELECT extracted_text FROM contract_docs WHERE id = $1 AND org_id = $2`,
    [id, orgId],
  );
  if (!doc) return c.json({ error: "not_found" }, 404);
  if (!doc.extracted_text || doc.extracted_text.length < 30) {
    return c.json({ error: "no_extracted_text" }, 422);
  }

  if (!useStream) {
    // Non-streaming mode (rare; mainly for curl tests)
    const clauses: RiskClause[] = [];
    let model = "pending";
    for await (const evt of scanContractStream(doc.extracted_text)) {
      if (evt.type === "clause") clauses.push(evt.clause);
      if (evt.type === "done") model = evt.model;
    }
    const overallRisk = computeOverallRisk(clauses);
    await persistScan(id, model, overallRisk, clauses);
    return c.json({ doc_id: id, model, overall_risk: overallRisk, clauses });
  }

  // Streaming SSE
  return streamSSE(c, async (stream) => {
    await query(`UPDATE contract_docs SET status = 'scanning' WHERE id = $1`, [id]);
    const clauses: RiskClause[] = [];
    let model = "pending";
    try {
      for await (const evt of scanContractStream(doc.extracted_text!)) {
        if (evt.type === "clause") {
          clauses.push(evt.clause);
          await stream.writeSSE({
            event: "clause",
            data: JSON.stringify(evt.clause),
            id: String(clauses.length),
          });
        } else if (evt.type === "done") {
          model = evt.model;
        } else if (evt.type === "info") {
          await stream.writeSSE({ event: "info", data: JSON.stringify(evt) });
        }
      }
      const overallRisk = computeOverallRisk(clauses);
      await persistScan(id, model, overallRisk, clauses);
      await stream.writeSSE({
        event: "summary",
        data: JSON.stringify({ overall_risk: overallRisk, clause_count: clauses.length, model }),
      });
    } catch (err) {
      await query(`UPDATE contract_docs SET status = 'failed' WHERE id = $1`, [id]);
      await stream.writeSSE({
        event: "error",
        data: JSON.stringify({ message: err instanceof Error ? err.message : String(err) }),
      });
    }
  });
});

// ----------------------------------------------------------------- helpers

function computeOverallRisk(clauses: RiskClause[]): "low" | "medium" | "high" {
  if (clauses.some((c) => c.risk_level === "high")) return "high";
  if (clauses.some((c) => c.risk_level === "medium")) return "medium";
  return "low";
}

async function persistScan(
  docId: string,
  model: string,
  overallRisk: "low" | "medium" | "high",
  clauses: RiskClause[],
) {
  await query(
    `INSERT INTO contract_scans (doc_id, model, overall_risk, clauses)
       VALUES ($1, $2, $3, $4)`,
    [docId, model, overallRisk, JSON.stringify(clauses)],
  );
  await query(
    `UPDATE contract_docs SET status = 'scanned', scanned_at = now()
       WHERE id = $1`,
    [docId],
  );
}
