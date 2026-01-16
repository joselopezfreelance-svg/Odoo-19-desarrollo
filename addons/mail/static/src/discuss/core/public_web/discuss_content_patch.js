import { DiscussContent } from "@mail/core/public_web/discuss_content";
import { Call } from "@mail/discuss/call/common/call";
import { PipBanner } from "@mail/discuss/call/common/pip_banner";
import { _t } from "@web/core/l10n/translation";
import { useService } from "@web/core/utils/hooks";

import { patch } from "@web/core/utils/patch";

Object.assign(DiscussContent.components, { Call, PipBanner });

patch(DiscussContent.prototype, {
    setup() {
        super.setup(...arguments);
        this.rtc = useService("discuss.rtc");
    },
    get threadDescriptionTooltip() {
        return this.thread.channel?.description
            ? _t(`Description: "%(channel_description)s"`, {
                  channel_description: this.thread.channel.description,
              })
            : super.threadDescriptionTooltip;
    },
});
