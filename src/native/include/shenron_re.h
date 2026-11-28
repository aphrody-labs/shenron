/* SPDX-License-Identifier: Apache-2.0
 * C11/C++20 ABI header for Shenron's pure-Rust reverse engineering & binary parser crate (`aphrody-re`).
 */
#ifndef SHENRON_RE_H
#define SHENRON_RE_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define SHENRON_RE_ABI_VERSION 1u

uint32_t nie_dbxv2_re_abi_version(void);
const char *nie_dbxv2_re_version(void);

uint32_t shenron_re_abi_version(void);
const char *shenron_re_version(void);

void shenron_re_free_string(char *ptr);
void shenron_re_free_bytes(uint8_t *ptr, size_t len);

char *shenron_re_triage_json(const uint8_t *data, size_t len);
char *shenron_re_cpk_list_json(const uint8_t *data, size_t len);
uint8_t *shenron_re_cpk_extract(
    const uint8_t *archive_ptr,
    size_t archive_len,
    const char *filename_ptr,
    size_t *out_len
);
char *shenron_re_bac_parse_json(const uint8_t *data, size_t len);
char *shenron_re_bdm_parse_json(const uint8_t *data, size_t len);
char *shenron_re_cus_parse_json(const uint8_t *data, size_t len);
char *shenron_re_pup_parse_json(const uint8_t *data, size_t len);
char *shenron_re_msg_parse_json(const uint8_t *data, size_t len);
char *shenron_re_sav_parse_json(const uint8_t *data, size_t len);
char *shenron_re_catalog_json(void);
char *shenron_re_live_process_find(const char *process_name_ptr);
char *shenron_re_live_battle_read(uint32_t pid, uint64_t address);
char *shenron_re_unified_state_json(
    const uint8_t *save_ptr,
    size_t save_len,
    const uint8_t *cus_ptr,
    size_t cus_len,
    const uint8_t *bac_ptr,
    size_t bac_len,
    const uint8_t *bdm_ptr,
    size_t bdm_len,
    uint32_t pid
);

#ifdef __cplusplus
}
#endif

#endif /* SHENRON_RE_H */
