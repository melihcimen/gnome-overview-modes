import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ANIMATION_TIME} from 'resource:///org/gnome/shell/ui/overview.js';

const DOUBLE_PRESS_MS = 400;

// mode: null = normal overview (Super, Activities button, hot corner),
//       'apps' = app grid via double Super, 'search' = opened with Ctrl+Enter.
export default class OverviewModesExtension extends Extension {
    enable() {
        const display = global.display;
        const overview = Main.overview;
        this._mode = null;

        // Super -> app grid.
        this._origKeyId = GObject.signal_handler_find(display, {signalId: 'overlay-key'});
        if (this._origKeyId)
            GObject.signal_handler_block(display, this._origKeyId);
        // Super -> normal overview with windows; Super twice quickly -> app grid.
        this._lastSuper = 0;
        this._keyId = display.connect('overlay-key', () => {
            const now = GLib.get_monotonic_time() / 1000;
            const quick = now - this._lastSuper < DOUBLE_PRESS_MS;
            this._lastSuper = now;

            if (overview.visible) {
                const button = overview._overview?._controls?.dash?.showAppsButton;
                if (quick && this._mode === null && button && !button.checked) {
                    this._mode = 'apps';
                    button.checked = true;
                    this._lastSuper = 0;
                } else {
                    overview.hide();
                }
                return;
            }
            this._mode = null;
            overview.show();
        });

        // Ctrl+Enter -> search only.
        this._settings = this.getSettings();
        Main.wm.addKeybinding('search-only', this._settings,
            Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
            () => {
                if (overview.visible) {
                    overview.hide();
                    return;
                }
                this._mode = 'search';
                overview.show();
            });

        // Search mode: the overview normally shrinks the whole desktop into a
        // card. Hide that card, keep the real desktop visible underneath during
        // the animation and fade the (blurred) overview background in over it,
        // so the screen only blurs in place without shrinking.
        this._showingId = overview.connect('showing', () => {
            if (this._mode !== 'search')
                return;
            this._hideCard();
            this._fadeBackground(0, 255, () => Main.layoutManager._updateVisibility());
        });
        this._hidingId = overview.connect('hiding', () => {
            if (this._mode !== 'search')
                return;
            this._hideCard();
            this._fadeBackground(255, 0, null);
        });
        this._hiddenId = overview.connect('hidden', () => {
            this._restoreBackground();
            this._mode = null;
        });

        // Esc closes the overview at once in 'apps' and 'search' modes,
        // unless an app folder is open (then Esc closes the folder first).
        this._escId = global.stage.connect('captured-event', (_a, event) => {
            if (!overview.visible || !this._mode)
                return Clutter.EVENT_PROPAGATE;
            if (event.type() !== Clutter.EventType.KEY_PRESS ||
                event.get_key_symbol() !== Clutter.KEY_Escape)
                return Clutter.EVENT_PROPAGATE;
            const appDisplay = overview._overview?._controls?._appDisplay;
            if (appDisplay?._displayingDialog)
                return Clutter.EVENT_PROPAGATE;
            overview.hide();
            return Clutter.EVENT_STOP;
        });
    }

    _hideCard() {
        const wd = Main.overview._overview?._controls?._workspacesDisplay;
        const view = wd?._workspacesViews?.[Main.layoutManager.primaryIndex];
        if (!view)
            return;
        for (const ws of view.get_children()) {
            ws.remove_transition?.('opacity');
            ws.opacity = 0;
        }
    }

    // Opaque things that cover the desktop while the overview is shown:
    // the theme colour of overviewGroup and blur-my-shell's background group.
    _backgroundActors() {
        const group = Main.layoutManager.overviewGroup;
        const skip = new Set([Main.overview._overview, Main.overview._coverPane]);
        return group.get_children().filter(c => !skip.has(c));
    }

    _fadeBackground(from, to, done) {
        const token = this._fadeToken = (this._fadeToken ?? 0) + 1;
        const actors = this._backgroundActors();
        for (const actor of actors)
            actor.remove_transition?.('opacity');
        const group = Main.layoutManager.overviewGroup;
        group.set_style('background-color: transparent;');
        global.window_group.visible = true;
        this._faded = actors;
        let pending = actors.length;
        const finish = () => {
            if (--pending <= 0 && done && token === this._fadeToken)
                done();
        };
        if (!pending) {
            pending = 1;
            finish();
        }
        for (const actor of actors) {
            actor.remove_transition?.('opacity');
            actor.opacity = from;
            actor.ease({
                opacity: to,
                duration: ANIMATION_TIME,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                onStopped: finish,
            });
        }
    }

    _restoreBackground() {
        this._fadeToken = (this._fadeToken ?? 0) + 1;
        for (const actor of this._faded ?? []) {
            actor.remove_transition?.('opacity');
            actor.opacity = 255;
        }
        this._faded = null;
        Main.layoutManager.overviewGroup.set_style(null);
        Main.layoutManager._updateVisibility();
    }

    disable() {
        const display = global.display;
        const overview = Main.overview;
        Main.wm.removeKeybinding('search-only');
        if (this._keyId)
            display.disconnect(this._keyId);
        if (this._origKeyId)
            GObject.signal_handler_unblock(display, this._origKeyId);
        for (const id of [this._showingId, this._hidingId, this._hiddenId])
            if (id)
                overview.disconnect(id);
        if (this._escId)
            global.stage.disconnect(this._escId);
        this._restoreBackground();
        this._keyId = this._origKeyId = this._showingId = this._hidingId =
            this._hiddenId = this._escId = null;
        this._settings = null;
        this._mode = null;
    }
}
