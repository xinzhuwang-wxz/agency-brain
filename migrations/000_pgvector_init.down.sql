-- agency-brain: 000_pgvector_init.down.sql
-- 注意：DROP EXTENSION 会级联删除依赖 vector 类型的列。
-- 仅在确认无任何业务数据使用 pgvector 时执行。

DROP EXTENSION IF EXISTS vector;
