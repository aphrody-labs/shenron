-- SPDX-License-Identifier: Apache-2.0
-- Non-destructive rollback for 20261213_shenron_compute_rag.sql:
-- drops only newly added compatibility views/GPU index/helper artifacts while
-- preserving existing documents and E5 vectors.

DROP VIEW IF EXISTS shenron_compute.aphrody_shenron_vectors;
DROP VIEW IF EXISTS shenron_compute.aphrody_rag_documents;
DROP VIEW IF EXISTS shenron_compute.aphrody_rag_cache_state;
DROP INDEX IF EXISTS shenron_compute.shenron_rag_documents_visible_kind_idx;
DROP TRIGGER IF EXISTS shenron_gpu_vector_cache_revision ON shenron_compute.shenron_gpu_vectors;
DROP TABLE IF EXISTS shenron_compute.shenron_gpu_vectors;
