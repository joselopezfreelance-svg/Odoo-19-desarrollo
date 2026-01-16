import { registerThreadAction } from "@mail/core/common/thread_actions";

import { _t } from "@web/core/l10n/translation";
import { LivechatChannelInfoList } from "@im_livechat/core/web/livechat_channel_info_list";
import { patch } from "@web/core/utils/patch";
import { joinChannelAction } from "@mail/discuss/core/web/thread_actions";

registerThreadAction("livechat-info", {
    actionPanelComponent: LivechatChannelInfoList,
    actionPanelComponentProps: ({ thread }) => ({ thread }),
    actionPanelOuterClass: "o-livechat-ChannelInfoList bg-inherit",
    condition: ({ channel, owner, store }) =>
        channel?.channel_type === "livechat" &&
        store.self_user?.share === false &&
        !owner.isDiscussSidebarChannelActions,
    icon: "fa fa-fw fa-info",
    name: _t("Information"),
    actionPanelOpen: ({ store }) => {
        store.discuss.isLivechatInfoPanelOpenByDefault = true;
    },
<<<<<<< f8949f3456b71227d730c51ea033b4df3e9ba600
    actionPanelClose: ({ store }) => {
        store.discuss.isLivechatInfoPanelOpenByDefault = false;
||||||| 15160b2ce4efb2cf25d138eafd6c80cf8afe4a40
    close: ({ store }) => {
        store.discuss.isLivechatInfoPanelOpenByDefault = false;
=======
    close: ({ action, store }) => {
        if (action.condition) {
            store.discuss.isLivechatInfoPanelOpenByDefault = false;
        }
>>>>>>> 5ec3827dc950492fde769c5474325914d44ec5a7
    },
    sequence: 10,
    sequenceGroup: 7,
});
registerThreadAction("livechat-status", {
    actionPanelComponent: LivechatChannelInfoList,
    actionPanelComponentProps: ({ thread }) => ({ thread }),
    actionPanelOuterClass: "o-livechat-ChannelInfoList bg-inherit",
    condition: ({ channel, store, owner }) =>
        channel?.channel_type === "livechat" &&
        store.has_access_livechat &&
        !channel.livechat_end_dt &&
        !owner.isDiscussContent,
    dropdown: true,
    dropdownMenuClass: "p-0",
    dropdownTemplate: "im_livechat.LivechatStatusSelection",
    dropdownTemplateParams: ({ thread }) => ({ livechatThread: thread }),
    icon: ({ channel, store }) => {
        const btn = store.livechatStatusButtons.find(
            (btn) => btn.status === channel.livechat_status
        );
        if (!btn) {
            return undefined;
        }
        return {
            template: "im_livechat.LivechatStatusLabel",
            params: { btn, inThreadActions: true },
        };
    },
    name: ({ channel }) => channel.livechatStatusLabel,
    nameClass: "fst-italic small",
    sequence: ({ owner }) => (owner.isDiscussSidebarChannelActions ? 10 : 5),
    sequenceGroup: ({ owner }) => (owner.isDiscussSidebarChannelActions ? 5 : 7),
});

patch(joinChannelAction, {
    async onSelected({ channel, store, thread }) {
        if (channel.livechat_status === "need_help") {
            const hasJoined = await store.env.services.orm.call(
                "discuss.channel",
                "livechat_join_channel_needing_help",
                [[channel.id]]
            );
            if (!hasJoined && thread.isDisplayed) {
                store.env.services.notification.add(
                    _t("Someone has already joined this conversation"),
                    { type: "warning" }
                );
            }
        } else {
            super.onSelected(...arguments);
        }
    },
});
