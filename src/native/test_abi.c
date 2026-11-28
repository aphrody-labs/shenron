/* SPDX-License-Identifier: Apache-2.0
 * Compile-time C11/C++20 header & ABI layout sanity test for `src/native/include/shenron_re.h`.
 */
#include "shenron_re.h"

#include <stddef.h>
#include <stdint.h>

_Static_assert(SHENRON_RE_ABI_VERSION == 1u, "ABI version must match crates/shenron-re/src/ffi.rs");
_Static_assert(sizeof(size_t) >= 4, "size_t must be at least 32-bit");
_Static_assert(sizeof(uint32_t) == 4, "uint32_t must be 4 bytes");

int main(void) {
    return 0;
}
