use crate::utils::endianness::Endianness;

pub trait FromSlice
where
    Self: Sized,
{
    fn from_slice<E: Endianness>(slice: &[u8], offset: usize) -> Self;
}

impl FromSlice for u8 {
    fn from_slice<E: Endianness>(slice: &[u8], offset: usize) -> Self {
        slice[offset]
    }
}

/// Bounds-checked fixed-size read: panics on an out-of-range offset like slice indexing does.
fn array_at<const N: usize>(slice: &[u8], offset: usize) -> [u8; N] {
    let mut out = [0u8; N];
    out.copy_from_slice(&slice[offset..offset + N]);
    out
}

macro_rules! impl_from_slice {
    ($($ty:ty => $get:ident),* $(,)?) => {$(
        impl FromSlice for $ty {
            fn from_slice<E: Endianness>(slice: &[u8], offset: usize) -> Self {
                E::$get(array_at(slice, offset))
            }
        }
    )*};
}

impl_from_slice! {
    u16 => get_u16,
    i16 => get_i16,
    u32 => get_u32,
    i32 => get_i32,
    f32 => get_f32,
    u64 => get_u64,
    i64 => get_i64,
    f64 => get_f64,
}

#[macro_export]
macro_rules! from_slice {
    ($var:expr, $ty:ty, $en:ty, $ofs:literal) => {
        <$ty>::from_slice::<$en>($var, $ofs)
    };
    ($var:expr, $ty:ty, $ofs:literal) => {
        from_slice!($var, $ty, BigEndian, $ofs)
    };
    ($var:expr, $ty:ty) => {
        from_slice!($var, $ty, BigEndian, 0)
    };
    ($var:expr, $ty:ty, $en:ty) => {
        from_slice!($var, $ty, $en, 0)
    };
}
