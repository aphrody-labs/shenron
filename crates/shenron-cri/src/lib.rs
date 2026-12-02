// The CriFsV2Lib port still carries raw-pointer decompression (layla), the free-list slab and the
// table header views without per-block SAFETY notes; every other workspace lint applies.
#![allow(clippy::undocumented_unsafe_blocks)]
#[cfg(feature = "cpk")]
pub mod cpk {
    pub mod compress {
        #[cfg(feature = "cpk_compression_layla")]
        pub mod layla;
    }
    pub mod encrypt {
        pub mod data;
        #[cfg(feature = "cpk_encryption_p5r")]
        pub mod p5r;
        #[cfg(feature = "cpk_encryption_table")]
        pub mod table;
    }
    pub mod file;
    pub mod free_list;
    pub mod header;
    pub mod reader;
}
pub mod schema {
    pub mod columns;
    pub mod header;
    pub mod rows;
    pub mod strings;
}
pub mod utils {
    pub mod endianness;
    pub mod error;
    #[cfg_attr(target_arch = "x86_64", path = "x86_64.rs")]
    pub mod intrinsics;
    pub mod slice;
    // #[cfg_attr(target_arch = "arm", path = "arm.rs")]
    // pub mod intrinsics;
    pub mod reader;
    pub mod table;
    pub mod version;
}
