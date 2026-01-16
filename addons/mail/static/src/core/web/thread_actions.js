import { threadActionsRegistry } from "@mail/core/common/thread_actions";
import { useComponent, useState } from "@odoo/owl";

import { _t } from "@web/core/l10n/translation";
import { useService } from "@web/core/utils/hooks";
import { GetOpenRecordActionRequest } from "@web/webclient/actions/action_service";

threadActionsRegistry
    .add("mark-all-read", {
        condition(component) {
            return component.thread?.id === "inbox";
        },
        disabledCondition(component) {
            return component.thread.isEmpty && !component.store.inbox.counter;
        },
        open(component) {
            component.orm.silent.call("mail.message", "mark_all_as_read");
        },
        sequence: 1,
        text: _t("Mark all read"),
    })
    .add("unstar-all", {
        condition(component) {
            return component.thread?.id === "starred";
        },
        disabledCondition(component) {
            return component.thread.isEmpty;
        },
        open(component) {
            component.store.unstarAll();
        },
        sequence: 2,
        setup() {
            const component = useComponent();
            component.store = useState(useService("mail.store"));
        },
        text: _t("Unstar all"),
    })
    .add("expand-form", {
        condition(component) {
            return (
                component.thread &&
                !["mail.box", "discuss.channel"].includes(component.thread.model) &&
                component.props.chatWindow?.isOpen
            );
        },
        setup() {
            const component = useComponent();
            component.actionService = useService("action");
        },
        icon: "fa fa-fw fa-expand",
        name: _t("Open"),
        open(component) {
            const actionRequest = GetOpenRecordActionRequest.getActionRequest({
                model: component.thread.model,
                resId: component.thread.id,
            });
            component.actionService.doAction(actionRequest);
            component.props.chatWindow.close();
        },
        sequence: 40,
        sequenceGroup: 20,
    });
