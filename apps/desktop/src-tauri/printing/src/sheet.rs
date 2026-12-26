pub(crate) const BORDER_POINTS: f32 = 0.75;
pub(crate) const LINE_POINTS: f32 = 0.5;

/// One page. Lengths are millimetres from the bottom left corner, font sizes are points.
#[derive(Debug, Clone, PartialEq)]
pub struct Sheet {
    pub title: String,
    pub width: f32,
    pub height: f32,
    pub elements: Vec<Element>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum Element {
    /// `y` is the baseline.
    Text {
        text: String,
        size: f32,
        x: f32,
        y: f32,
        weight: Weight,
    },
    /// An outline, `x` and `y` are its bottom left corner.
    Rect {
        x: f32,
        y: f32,
        width: f32,
        height: f32,
    },
    /// A thin horizontal line to write on.
    Line { x: f32, y: f32, width: f32 },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Weight {
    Normal,
    Bold,
}

impl Sheet {
    pub fn a6(title: &str) -> Self {
        Self {
            title: title.to_string(),
            width: 105.0,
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
        });
    }

    pub fn line(&mut self, x: f32, y: f32, width: f32) {
        self.elements.push(Element::Line { x, y, width });
    }
}
