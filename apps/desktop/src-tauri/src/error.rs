use sea_orm::DbErr;
use serde::Serialize;

#[derive(Debug, thiserror::Error, Serialize, specta::Type)]
#[serde(tag = "kind", content = "message")]
pub enum AppError {
    #[error("{0}")]
    NotFound(String),
    #[error("{0}")]
    Database(String),
    #[error("{0}")]
    Print(String),
    #[error("{0}")]
    Invalid(String),
}

impl From<DbErr> for AppError {
    fn from(err: DbErr) -> Self {
        match err {
            DbErr::RecordNotFound(message) => Self::NotFound(message),
            DbErr::Custom(message) => Self::Invalid(message),
            other => Self::Database(other.to_string()),
        }
    }
}

impl From<service::ResultError> for AppError {
    fn from(err: service::ResultError) -> Self {
        match err {
            service::ResultError::Db(err) => err.into(),
            other => Self::Invalid(other.to_string()),
        }
    }
}

impl From<service::KoError> for AppError {
    fn from(err: service::KoError) -> Self {
        match err {
            service::KoError::Db(err) => err.into(),
            other => Self::Invalid(other.to_string()),
        }
    }
}

impl From<service::CupError> for AppError {
    fn from(err: service::CupError) -> Self {
        match err {
            service::CupError::Db(err) => err.into(),
            service::CupError::Result(err) => err.into(),
            other => Self::Invalid(other.to_string()),
        }
    }
}

impl From<printing::PrintError> for AppError {
    fn from(err: printing::PrintError) -> Self {
        Self::Print(err.to_string())
    }
}

impl From<speech::SpeechError> for AppError {
    fn from(err: speech::SpeechError) -> Self {
        Self::Invalid(err.to_string())
    }
}

pub type AppResult<T> = Result<T, AppError>;
