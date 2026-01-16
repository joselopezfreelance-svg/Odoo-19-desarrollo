import { Component } from "@odoo/owl";

import { AvatarStack } from "@mail/discuss/core/common/avatar_stack";

import { _t } from "@web/core/l10n/translation";
import { useService } from "@web/core/utils/hooks";

export class CallPresentationBar extends Component {
    static template = "discuss.CallPresentationBar";
    static props = {};
    static components = { AvatarStack };

    setup() {
        this.store = useService("mail.store");
    }

    get isAnyonePresenting() {
        return this.sessions.some((session) => session.is_screen_sharing_on);
    }

    get isSelfPresenting() {
        return this.store.rtc.selfSession.is_screen_sharing_on;
    }

    get presenterPersonas() {
        return this.presenterSessions.map((s) => s.channel_member_id.persona);
    }

    get presenterSessions() {
        const rtc = this.store.rtc;
        if (this.isSelfPresenting) {
            return [rtc.selfSession];
        }
        const activeSession = rtc.selfSession.channel.activeRtcSession;
        if (activeSession?.mainVideoStreamType === "screen") {
            return [activeSession];
        }
        return this.sessions.filter((s) => s.is_screen_sharing_on);
    }

    get presenterText() {
        const presenterNames = this.presenterSessions.map((s) => s.channel_member_id.name);
        const count = presenterNames.length;
        if (this.isSelfPresenting) {
            return _t("You are presenting");
        }
        if (count === 1) {
            return _t("%(name)s is presenting", { name: presenterNames[0] });
        } else if (count === 2) {
            return _t("%(name1)s and %(name2)s are presenting", {
                name1: presenterNames[0],
                name2: presenterNames[1],
            });
        } else {
            return _t("%(name1)s, %(name2)s and %(more)s more are presenting", {
                name1: presenterNames[0],
                name2: presenterNames[1],
                more: String(count - 2),
            });
        }
    }

    get sessions() {
        return this.store.rtc.channel?.rtc_session_ids ?? [];
    }

    onClickStopPresentation() {
        this.store.rtc.toggleVideo("screen", false);
    }

    togglePresentationAudio() {
        this.store.rtc.screenAudioTrack.enabled = !this.store.rtc.screenAudioTrack.enabled;
    }
}
