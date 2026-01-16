import { AttendeeCalendarActivityListPopoverItem } from "@calendar/views/attendee_calendar/attendee_calendar_activity_list_popover/attendee_calendar_activity_list_popover_item";
import { compareDatetime } from "@mail/utils/common/misc";
import { Dialog } from "@web/core/dialog/dialog";
import { useService } from "@web/core/utils/hooks";

import { Component, onWillUpdateProps } from "@odoo/owl";

/**
 * @typedef {Object} Props
 * @property {number[]} activityIds
 * @property {function} close
 * @property {function} onActivityChanged
 * @extends {Component<Props, Env>}
 *
 * Highly inspired from the "ActivityListPopover" mail component.
 * Instead of managing the activities for a specific record (specific selected records),
 * this component "activityIds" props refers to the current user activities for a specific date
 * (cf AttendeeCalendarCommonRenderer)
 */
export class AttendeeCalendarActivityListPopover extends Component {
    static components = { Dialog, AttendeeCalendarActivityListPopoverItem };
    static props = ["activityIds", "close", "model", "onActivityChanged"];
    static template = "calendar.AttendeeCalendarActivityListPopover";
    setup() {
        super.setup();
        this.action = useService("action");
        this.orm = useService("orm");
        this.store = useService("mail.store");
        this.updateFromProps(this.props);
        onWillUpdateProps((props) => this.updateFromProps(props));
    }

    get activities() {
        /** @type {import("models").Activity[]} */
        const activities = Object.values(this.store["mail.activity"].records);
        return activities
            .filter((activity) => this.props.activityIds.includes(activity.id))
            .sort((a, b) => compareDatetime(a.date_deadline, b.date_deadline) || a.id - b.id);
    }

    async updateFromProps(props) {
        const data = await this.orm.silent.call("mail.activity", "activity_format", [
            props.activityIds,
        ]);
        this.store.insert(data);
    }

    /**
     * Open a list view modal with all the popover activities.
     */
    async onClickViewAll() {
        const action = await this.action.loadAction("mail.mail_activity_action_my");
        this.action.doAction({
            ...action,
            domain: [["id", "in", this.props.activityIds]],
            context: {}, // Prevent default search filters
            view_mode: "list",
            views: action.views.filter((v) => ["list", "search"].includes(v[1])),
        });
        this.props.close();
    }
}
