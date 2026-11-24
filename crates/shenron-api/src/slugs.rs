// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Canonical ASCII slugs, series metadata registry, and series aura colors shared across
//! `dragonballfr.com`, `tv.dragonballfr.com`, and the Discord bot.

use serde::Serialize;

/// Metadata descriptor for one Dragon Ball anime series.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SeriesMeta {
    pub code: &'static str,
    pub slug: &'static str,
    pub label: &'static str,
    pub short_label: &'static str,
    pub title_native: &'static str,
    pub title_romaji: &'static str,
    pub status: &'static str,
    pub studio: &'static str,
    pub langs: &'static [&'static str],
    pub era: &'static str,
    pub years: &'static str,
    pub description: &'static str,
    pub accent_hex: &'static str,
    pub trailer_url: Option<&'static str>,
}

/// Complete Dragon Ball anime series registry in canonical display order.
pub const SERIES_REGISTRY: &[SeriesMeta] = &[
    SeriesMeta {
        code: "DBS_BEERUS",
        slug: "dragon-ball-super-beerus",
        label: "Dragon Ball Super: Beerus",
        short_label: "DBS: Beerus",
        title_native: "ドラゴンボール超 ビルス",
        title_romaji: "Doragon Bōru Sūpā: Birusu",
        status: "En cours",
        studio: "Toei Animation",
        langs: &["vostfr", "vo"],
        era: "Âge 778",
        years: "2026",
        description: "Le réveil du Dieu de la Destruction de l'Univers 7 et la naissance du Super Saiyan Divin.",
        accent_hex: "#c84bff",
        trailer_url: Some("https://dragonball-super.com/"),
    },
    SeriesMeta {
        code: "DB_DAIMA",
        slug: "dragon-ball-daima",
        label: "Dragon Ball DAIMA",
        short_label: "DAIMA",
        title_native: "ドラゴンボールDAIMA",
        title_romaji: "Doragon Bōru Daima",
        status: "Terminé",
        studio: "Toei Animation",
        langs: &["vostfr", "vf", "vo"],
        era: "Âge 775",
        years: "2024–2025",
        description: "Rajeunis par un vœu dans le Royaume des Démons, Son Goku et ses alliés explorent trois mondes inédits.",
        accent_hex: "#ff7a1a",
        trailer_url: Some("https://dragonballdaima.com/"),
    },
    SeriesMeta {
        code: "DB",
        slug: "dragon-ball",
        label: "Dragon Ball",
        short_label: "Dragon Ball",
        title_native: "ドラゴンボール",
        title_romaji: "Doragon Bōru",
        status: "Terminé",
        studio: "Toei Animation",
        langs: &["vostfr", "vf"],
        era: "Âge 749–756",
        years: "1986–1989",
        description: "Des montagnes du Mont Paozu aux tournois Tenkaichi Budokai, l'enfance et les premières quêtes de Son Goku.",
        accent_hex: "#edc760",
        trailer_url: None,
    },
    SeriesMeta {
        code: "DBZ",
        slug: "dragon-ball-z",
        label: "Dragon Ball Z",
        short_label: "DBZ",
        title_native: "ドラゴンボールZ",
        title_romaji: "Doragon Bōru Zetto",
        status: "Terminé",
        studio: "Toei Animation",
        langs: &["vostfr", "vf"],
        era: "Âge 761–784",
        years: "1989–1996",
        description: "Saiyans, Namek, Freezer, Cell et Majin Boo : l'épopée légendaire qui a défini l'anime shōnen.",
        accent_hex: "#ff7a1a",
        trailer_url: None,
    },
    SeriesMeta {
        code: "DBZ_KAI",
        slug: "dragon-ball-z-kai",
        label: "Dragon Ball Z Kai",
        short_label: "DBZ Kai",
        title_native: "ドラゴンボール改",
        title_romaji: "Doragon Bōru Kai",
        status: "Terminé",
        studio: "Toei Animation",
        langs: &["vostfr", "vf"],
        era: "Âge 761–767",
        years: "2009–2011",
        description: "Montage remastérisé et fidèle au manga original de l'arrivée de Raditz jusqu'au Cell Game.",
        accent_hex: "#f59e0b",
        trailer_url: None,
    },
    SeriesMeta {
        code: "DBZ_KAI_FINAL",
        slug: "dragon-ball-z-kai-final-chapters",
        label: "Dragon Ball Z Kai: The Final Chapters",
        short_label: "Kai Final",
        title_native: "ドラゴンボール改 魔人ブウ編",
        title_romaji: "Doragon Bōru Kai: Majin Bū-hen",
        status: "Terminé",
        studio: "Toei Animation",
        langs: &["vostfr", "vf"],
        era: "Âge 774–784",
        years: "2014–2015",
        description: "L'arc Majin Boo remastérisé en haute définition jusqu'au 28e Tenkaichi Budokai.",
        accent_hex: "#f59e0b",
        trailer_url: None,
    },
    SeriesMeta {
        code: "DBGT",
        slug: "dragon-ball-gt",
        label: "Dragon Ball GT",
        short_label: "DBGT",
        title_native: "ドラゴンボールGT",
        title_romaji: "Doragon Bōru Jī Tī",
        status: "Terminé",
        studio: "Toei Animation",
        langs: &["vostfr", "vf"],
        era: "Âge 789–889",
        years: "1996–1997",
        description: "Voyage galactique, Baby, Super C-17 et les Dragons Maléfiques jusqu'au Super Saiyan 4.",
        accent_hex: "#ef4444",
        trailer_url: None,
    },
    SeriesMeta {
        code: "DBS",
        slug: "dragon-ball-super",
        label: "Dragon Ball Super",
        short_label: "DBS",
        title_native: "ドラゴンボール超",
        title_romaji: "Doragon Bōru Sūpā",
        status: "Terminé",
        studio: "Toei Animation",
        langs: &["vostfr", "vf"],
        era: "Âge 778–780",
        years: "2015–2018",
        description: "Les douze univers, Goku Black, l'Ultra Instinct et le Tournoi du Pouvoir.",
        accent_hex: "#38c6ff",
        trailer_url: None,
    },
    SeriesMeta {
        code: "SDBH",
        slug: "super-dragon-ball-heroes",
        label: "Super Dragon Ball Heroes",
        short_label: "SDBH",
        title_native: "スーパードラゴンボールヒーローズ",
        title_romaji: "Sūpā Doragon Bōru Hīrōzu",
        status: "Terminé",
        studio: "Toei Animation",
        langs: &["vostfr", "vo"],
        era: "Chronologie SDBH",
        years: "2018–2024",
        description: "Planète Prison, Conflit Universel, Big Bang Mission et Ultra God Mission.",
        accent_hex: "#a855f7",
        trailer_url: None,
    },
];

/// Resolve a series code or slug (case-insensitive, aliases supported) into its [`SeriesMeta`].
#[must_use]
pub fn resolve_series_meta(raw: &str) -> Option<&'static SeriesMeta> {
    let norm = raw.trim().to_ascii_lowercase().replace('_', "-");
    let alias = match norm.as_str() {
        "dbs-beerus" | "beerus" | "dragon-ball-super-beerus" => "DBS_BEERUS",
        "db-daima" | "daima" | "dragon-ball-daima" => "DB_DAIMA",
        "db" | "dragon-ball" => "DB",
        "dbz" | "dragon-ball-z" => "DBZ",
        "dbz-kai" | "kai" | "dragon-ball-z-kai" => "DBZ_KAI",
        "dbz-kai-final" | "kai-final" | "dragon-ball-z-kai-final-chapters" => "DBZ_KAI_FINAL",
        "dbgt" | "gt" | "dragon-ball-gt" => "DBGT",
        "dbs" | "super" | "dragon-ball-super" => "DBS",
        "sdbh" | "heroes" | "super-dragon-ball-heroes" => "SDBH",
        _ => "",
    };
    if !alias.is_empty() {
        return SERIES_REGISTRY.iter().find(|s| s.code == alias);
    }
    SERIES_REGISTRY
        .iter()
        .find(|s| s.code.eq_ignore_ascii_case(raw.trim()) || s.slug.eq_ignore_ascii_case(&norm))
}

/// Convert a series code or slug to its canonical ASCII slug.
#[must_use]
pub fn series_slug_from_code(series: &str) -> String {
    resolve_series_meta(series)
        .map(|s| s.slug.to_owned())
        .unwrap_or_else(|| slugify(series))
}

/// Convert a series slug or alias into its canonical DB uppercase code.
#[must_use]
pub fn series_code_from_input(series: &str) -> String {
    resolve_series_meta(series)
        .map(|s| s.code.to_owned())
        .unwrap_or_else(|| series.trim().to_ascii_uppercase())
}

/// Canonical episode slug (e.g. `dragon-ball-z-ep-001`).
#[must_use]
pub fn canonical_episode_slug(
    series: &str,
    number_in_series: Option<i32>,
    existing_slug: Option<&str>,
    id: i64,
) -> String {
    if let Some(slug) = existing_slug.map(str::trim).filter(|s| !s.is_empty()) {
        return slug.to_owned();
    }
    let s = series_slug_from_code(series);
    let num = number_in_series.map_or(id, i64::from);
    format!("{s}-ep-{num:03}")
}

/// Simple ASCII slugifier.
#[must_use]
pub fn slugify(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut prev_dash = false;
    for ch in input.chars().flat_map(char::to_lowercase) {
        if ch.is_ascii_alphanumeric() {
            out.push(ch);
            prev_dash = false;
        } else if !prev_dash && !out.is_empty() {
            out.push('-');
            prev_dash = true;
        }
    }
    out.trim_end_matches('-').to_owned()
}

/// Accent hex color for a series aura badge.
#[must_use]
pub fn series_aura_color(series: Option<&str>) -> &'static str {
    series
        .and_then(resolve_series_meta)
        .map_or("#edc760", |meta| meta.accent_hex)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_all_series_codes_and_slugs() {
        assert_eq!(resolve_series_meta("dbz").unwrap().slug, "dragon-ball-z");
        assert_eq!(resolve_series_meta("dragon-ball-daima").unwrap().code, "DB_DAIMA");
        assert_eq!(resolve_series_meta("dbs_beerus").unwrap().accent_hex, "#c84bff");
        assert_eq!(canonical_episode_slug("DBZ", Some(1), None, 99), "dragon-ball-z-ep-001");
    }
}
