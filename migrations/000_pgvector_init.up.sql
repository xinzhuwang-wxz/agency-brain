-- agency-brain: 000_pgvector_init.up.sql
-- 启用 pgvector 扩展。必须先于其他迁移执行（编号 000 排在最前）。
-- Railway/Neon 默认提供 pgvector；本地用 pgvector/pgvector:pg16 镜像即可。

CREATE EXTENSION IF NOT EXISTS vector;
