# DINO RUN

A lightweight, offline-friendly endless runner built with vanilla HTML, CSS and JavaScript.

## Run locally

No build step, package manager, server, or external asset is required.

1. Open `index.html` in a browser, or
2. Open the folder in VS Code and use Live Server.

## Controls

- `Space`, `↑`, or `W`: jump / start
- `↓` or `S`: duck
- `P` or `Esc`: pause / resume
- Touch or click the game area: start / jump

## Features

- Canvas-based endless runner
- Cacti and flying obstacles
- Increasing difficulty and score
- Day / night atmosphere
- Locally saved best score (`localStorage`)
- Optional synthesized sound effects
- Keyboard, mouse, and touch input
- No external fonts, images, libraries, or network requests

## GitHub Pages

In the repository settings, open **Pages** and choose **Deploy from a branch** → **main** → **/(root)**.

The site will be published at:

https://028riu.github.io/dino/

## Project structure

```
dino/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── game.js
└── README.md
```

This repository is an independent implementation inspired by the endless-runner genre. It does not bundle Chromium's original source code or sprite assets.


## Latest update

The GitHub Pages build is refreshed from the latest `main` commit. Original Chromium T-Rex pixel sprites are included locally for offline play; see `THIRD_PARTY_NOTICES.md` for licensing.
