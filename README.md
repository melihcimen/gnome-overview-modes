<p align="center"><img src="assets/logo.png" width="128" alt=""></p>

# Overview Modes

A GNOME Shell extension that gives the overview three clear modes:

| Key | Opens |
|-----|-------|
| Super | the normal overview with your windows |
| Super twice (quickly) | the app grid |
| Ctrl+Enter | search only |

In search mode you see no window previews and nothing shrinks: the screen
blurs in place and you can type right away. It works like a launcher, but it
is the normal GNOME search, so all your search providers are there.

![Demo: Super, then Super twice, then Ctrl+Enter](screenshots/demo.webp)

![Search mode after Ctrl+Enter: the desktop is blurred in place, no window previews](screenshots/search-mode.png)

Esc closes the app grid and the search in one press, instead of first going
back to the window overview. If an app folder is open, Esc closes the folder
first.

The Activities button and the top-left hot corner still open the normal
window overview.

## Install

```sh
git clone https://github.com/melihcimen/gnome-overview-modes.git
cd gnome-overview-modes
make install
```

Log out and log back in, then:

```sh
gnome-extensions enable overview-modes@melihcimen.github.io
```

## Changing the search key

Ctrl+Enter is taken by the extension in every app while it is on. If you need
it somewhere else (for example to send messages), pick another key:

```sh
gsettings --schemadir ~/.local/share/gnome-shell/extensions/overview-modes@melihcimen.github.io/schemas \
  set org.gnome.shell.extensions.overview-modes search-only "['<Super>space']"
```

## Notes

- Search mode looks best with a blurred overview background, for example with
  [Blur my Shell](https://github.com/aunetx/blur-my-shell). Without it the
  background fades to the theme's overview color.
- The extension uses some internal parts of GNOME Shell, so a new GNOME
  version may break it. Tested on GNOME Shell 50 (Ubuntu).

## License

GPL-2.0-or-later. See [LICENSE](LICENSE).
