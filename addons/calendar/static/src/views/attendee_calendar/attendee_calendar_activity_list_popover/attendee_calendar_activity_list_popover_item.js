import { ActivityListPopoverItem } from "@mail/core/web/activity_list_popover_item";
import { useService } from "@web/core/utils/hooks";

export class AttendeeCalendarActivityListPopoverItem extends ActivityListPopoverItem {
    static template = "calendar.AttendeeCalendarActivityListPopoverItem";

    setup() {
        super.setup(...arguments);
        this.action = useService("action");
        this.orm = useService("orm");
    }

    async onClickOpenResRecord() {
        const action = await this.orm.call("mail.activity", "action_open_document", [
            this.props.activity.id,
        ]);
        this.action.doAction(action);
        this.props.onActivityChanged?.();
    }
}
