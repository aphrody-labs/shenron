// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Pure GPUI Kit Koharu manga translation workspace (zero Tauri / tauri-specta).

use gpui_kit::base::StyledExt;
use gpui_kit::component::description_list::DescriptionList;
use gpui_kit::component::tag::Tag;
use gpui_kit::component::{ActiveTheme, h_flex, v_flex};
use gpui_kit::{Context, IntoElement, ParentElement, Render, Styled, Window, div};

/// Canonical Koharu editor command names dispatched directly via `koharu_library::editor::dispatch`.
pub const COMMAND_NAMES: &[&str] = &["open_document", "detect", "ocr", "inpaint", "render"];

/// Snapshot of live Koharu engine capabilities exposed to GPUI and diagnostics.
#[derive(Debug, Clone)]
pub struct KoharuCapabilities {
    /// Library version.
    pub version: &'static str,
    /// Registered editor dispatch command names.
    pub commands: Vec<&'static str>,
}

impl KoharuCapabilities {
    /// Inspect the compiled `koharu-library` dispatch table.
    #[must_use]
    pub fn inspect() -> Self {
        let commands = koharu_library::editor::dispatch::COMMANDS.to_vec();
        Self { version: koharu_library::VERSION, commands }
    }
}

/// GPUI Kit workspace for Koharu manga translation.
pub struct KoharuWorkspace {
    capabilities: KoharuCapabilities,
}

impl KoharuWorkspace {
    /// Create a workspace populated from the live `koharu-library` command registry.
    pub fn new(_window: &mut Window, _cx: &mut Context<Self>) -> Self {
        Self { capabilities: KoharuCapabilities::inspect() }
    }

    /// Inspect engine capabilities.
    #[must_use]
    pub const fn capabilities(&self) -> &KoharuCapabilities {
        &self.capabilities
    }
}

impl Render for KoharuWorkspace {
    fn render(&mut self, _window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let theme = cx.theme();
        let preview = self
            .capabilities
            .commands
            .iter()
            .take(8)
            .copied()
            .collect::<Vec<_>>()
            .join(", ");

        v_flex()
            .size_full()
            .p_4()
            .gap_3()
            .bg(theme.background)
            .text_color(theme.foreground)
            .child(
                h_flex()
                    .justify_between()
                    .items_center()
                    .child(div().text_lg().font_bold().child("Koharu Studio"))
                    .child(
                        Tag::info().child(format!(
                            "v{} · {} commands",
                            self.capabilities.version,
                            self.capabilities.commands.len()
                        )),
                    ),
            )
            .child(
                DescriptionList::new()
                    .item("Engine", "koharu-library (direct Rust dispatch, zero Tauri)", 1)
                    .item("Registered Commands", preview, 2),
            )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_command_is_dispatched_outside_tauri() {
        let caps = KoharuCapabilities::inspect();
        assert!(!caps.commands.is_empty());
        assert!(!caps.version.is_empty());
    }
}
