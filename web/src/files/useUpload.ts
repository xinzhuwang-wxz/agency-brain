// files-pack reference: 3-step upload — presign, PUT to S3, complete.

import { useCallback, useState } from 'react';
import type { FileMeta, PresignedUpload } from '../generated/files-types';

export function useUpload(deps: { apiBase: string; fetcher: typeof fetch }) {
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  const upload = useCallback(
    async (file: File): Promise<FileMeta> => {
      setUploading(true);
      setProgress(0);
      try {
        const presignRes = await deps.fetcher(`${deps.apiBase}/files/uploads`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            contentType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
          }),
        });
        if (!presignRes.ok) throw new Error(`presign_failed:${presignRes.status}`);
        const presign = (await presignRes.json()) as PresignedUpload;

        await putWithProgress(presign, file, setProgress);

        const completeRes = await deps.fetcher(
          `${deps.apiBase}/files/uploads/${presign.id}/complete`,
          { method: 'POST' },
        );
        if (!completeRes.ok) throw new Error(`complete_failed:${completeRes.status}`);
        return (await completeRes.json()) as FileMeta;
      } finally {
        setUploading(false);
      }
    },
    [deps.apiBase, deps.fetcher],
  );

  return { upload, progress, uploading };
}

function putWithProgress(
  presign: PresignedUpload,
  file: File,
  onProgress: (p: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', presign.uploadUrl);
    for (const [k, v] of Object.entries(presign.headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`s3_put_${xhr.status}`)));
    xhr.onerror = () => reject(new Error('s3_put_network'));
    xhr.send(file);
  });
}
