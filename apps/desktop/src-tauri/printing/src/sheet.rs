use serde::{Deserialize, Serialize};

const BORDER: f32 = 0.75;
const LINE: f32 = 0.5;

// Specta types floats as `number | null`, for NaN; whole numbers become `number`.

/// One page. Lengths are millimetres from the bottom left corner, font sizes and strokes are points.
#[derive(Debug, Clone, PartialEq, Serialize, specta::Type)]
pub struct Sheet {
    pub title: String,
    #[specta(type = u32)]
    pub width: f32,
    #[specta(type = u32)]
    pub height: f32,
    pub elements: Vec<Element>,
}

#[derive(Debug, Clone, PartialEq, Serialize, specta::Type)]
#[serde(rename = "SheetElement", tag = "kind", rename_all = "snake_case")]
pub enum Element {
    /// `y` is the baseline.
    Text {
        text: String,
        #[specta(type = u32)]
        size: f32,
        #[specta(type = u32)]
        x: f32,
        #[specta(type = u32)]
        y: f32,
        weight: Weight,
    },
    /// An outline, `x` and `y` are its bottom left corner.
    Rect {
        #[specta(type = u32)]
        x: f32,
        #[specta(type = u32)]
        y: f32,
        #[specta(type = u32)]
        width: f32,
        #[specta(type = u32)]
        height: f32,
        #[specta(type = u32)]
        stroke: f32,
    },
    /// A thin horizontal line to write on.
    Line {
        #[specta(type = u32)]
        x: f32,
        #[specta(type = u32)]
        y: f32,
        #[specta(type = u32)]
        width: f32,
        #[specta(type = u32)]
        stroke: f32,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, specta::Type)]
#[serde(rename = "FontWeight", rename_all = "snake_case")]
pub enum Weight {
    Normal,
    Bold,
}

/// A5 lies on its side, so both are equally high and A5 is twice as wide.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, specta::Type)]
#[serde(rename_all = "snake_case")]
pub enum SheetSize {
    A5,
    A6,
}

impl Sheet {
    pub fn new(title: &str, size: SheetSize) -> Self {
        Self {
            title: title.to_string(),
            width: match size {
                SheetSize::A5 => 210.0,
                SheetSize::A6 => 105.0,
            },
            height: 148.0,
            elements: Vec::new(),
        }
    }

    pub fn text(&mut self, text: impl Into<String>, size: f32, x: f32, y: f32, weight: Weight) {
        let text = text.into();
        if text.is_empty() {
            return;
        }
        self.elements.push(Element::Text {
            text,
            size,
            x,
            y,
            weight,
        });
    }

    pub fn rect(&mut self, x: f32, y: f32, width: f32, height: f32) {
        self.elements.push(Element::Rect {
            x,
            y,
            width,
            height,
            stroke: BORDER,
        });
    }

    pub fn line(&mut self, x: f32, y: f32, width: f32) {
        self.elements.push(Element::Line {
            x,
            y,
            width,
            stroke: LINE,
        });
    }
}
