use std::cmp::Ordering;
use std::fmt::{Debug, Display, Formatter};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Version {
    major: u8,
    minor: u8,
    patch: u8,
}

impl Display for Version {
    fn fmt(&self, f: &mut Formatter<'_>) -> std::fmt::Result {
        write!(f, "{:x}.{:x}.{:x}", self.major, self.minor, self.patch)
    }
}

impl PartialOrd for Version {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        match self.major.partial_cmp(&other.major).unwrap() {
            Ordering::Equal => (),
            v => return Some(v)
        };
        match self.minor.partial_cmp(&other.minor).unwrap() {
            Ordering::Equal => (),
            v => return Some(v)
        };
        self.patch.partial_cmp(&other.patch)
    }
}

impl Ord for Version {
    fn cmp(&self, other: &Self) -> Ordering {
        match self.major.cmp(&other.major) {
            Ordering::Equal => (),
            v => return v
        };
        match self.minor.cmp(&other.minor) {
            Ordering::Equal => (),
            v => return v
        };
        self.patch.cmp(&other.patch)
    }
}

impl Default for Version {
    fn default() -> Self {
        Self {
            major: 0,
            minor: 0,
            patch: 0
        }
    }
}

impl From<u32> for Version {
    fn from(value: u32) -> Self {
        Self {
            major: ((value >> 0x18) & 0xff) as u8,
            minor: ((value >> 0x10) & 0xff) as u8,
            patch: ((value >> 0x8) & 0xff) as u8,
        }
    }
}

impl Version {
    pub fn new(major: u8, minor: u8, patch: u8) -> Self {
        Self { major, minor, patch }
    }
}