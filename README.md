# Turnier-TT

![App Icon](./public/logo.svg)

Welcome to Turnier-TT, the Table Tennis Tournament Software! This application is designed to help manage and organize table tennis tournaments with ease. Built using modern technologies, it leverages Tauri, Vite, React, and SeaORM to provide a smooth and efficient user experience. Please note that the software is currently under development as part of a Bachelor’s thesis project.

## Table of Contents

- [Features](#features)
- [Technologies](#technologies)
- [Installation](#installation)
- [Development](#development)
- [Usage](#usage)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Tournament Formats**:
  - Support for **group stage** and **knockout (KO)** tournament systems.
  - Automatic creation of matches for both formats.
- **Player and Group Management**:
  - Create, edit, and delete players with detailed profiles (e.g., name, club affiliation, ranking).
  - Assign and edit players to groups manually or through automated random distribution.
- **Match Management**:
  - Matches are automatically generated and can be assigned to specific tables.
  - Results can be entered, edited, and updated dynamically, affecting group rankings and knockout progress.
  - Display the tournament tree and group status in a dedicated window.
- **Game Sheet Printing**:
  - Print game sheets when a match is assigned to a table, including match details and placeholders for result documentation. (only on Windows)
- **Live Synchronization**:
  - Real-time synchronization with a central web server to display live tournament results online.
  - Automatic updates via WebSocket requests.
- **Offline Capability**:
  - Fully operational in offline mode, with data synchronization upon internet restoration.

## Technologies

- **[Tauri](https://tauri.app/)** A framework for building smaller, faster, and more secure desktop applications with web technologies.
- **[Vite](https://vitejs.dev/)** A fast build tool and development server for modern web projects.
- **[React](https://reactjs.org/)** A popular JavaScript library for building user interfaces.
- **[SeaORM](https://www.sea-ql.org/SeaORM/)** An asynchronous ORM (Object-Relational Mapper) for Rust, used for database management.

## Installation

To get started with this project, follow these steps:

1. **Clone the repository:**

   ```bash
   git clone https://github.com/your-username/your-repo.git
   cd your-rep

   ```

2. **Install dependencies**
   ```bash
   bun install
   ```
3. **Start dev Mode**
   ```bash
     bunx run dev
   ```

### SeaORM migration guide

1. Installing sea-orm-cli

   ```bash
   cargo install sea-orm-cli
   ```

2. Changing working directory

   ```bash
   cd src-tauri
   ```

3. Creating new migration

   ```
   sea-orm-cli migrate generate create_post_table
   ```

4. Regenerate entity files

   ```bash
   sea-orm-cli generate entity -o entity/src --lib --with-serde both --serde-skip-deserializing-primary-key
   ```

## Contributing

#### TODO

## Development

Architecture, roadmap and design decisions live in [docs/](docs/README.md).

#### TODO

## Usage

To use Turnier-TT, follow these steps:

**Download the Installer**:
Visit the releases page of the repository to download the installer for your operating system (e.g., Windows, macOS, or Linux).

**Run the Installer**:
After downloading the installer, run the application setup for your OS.

**Launch the Application**:
Once the installation is complete, open Turnier-TT from your applications folder (macOS), start menu (Windows), or application launcher (Linux).

**Begin Managing Tournaments**:
Start organizing, managing, and tracking your table tennis tournaments using the provided features.

Note: Printing functionality is currently only available on Windows.

**MacOS**:

If you're encountering issues with macOS security settings when running the app, try resetting extended attributes and re-signing the application:

```bash
xattr -rc /Applications/TurnierTT.app && codesign --force --deep --sign - /Applications/TurnierTT.app
```

## License

#### TODO
