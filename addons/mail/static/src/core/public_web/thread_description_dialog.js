import { Component, useState } from "@odoo/owl";
import { Dialog } from "@web/core/dialog/dialog";

export class ThreadDescriptionDialog extends Component {
    static props = ["thread", "close"];
    static components = { Dialog };
    static template = "mail.ThreadDescriptionDialog";

    setup() {
        super.setup();
        this.state = useState({
            editingDescription: false,
            editingDescriptionText: "",
        });
    }

    get textAttClass() {
        return { "pt-2 pb-3": true };
    }

    get textareaAttClass() {
        return { "form-control me-1 mt-2 mb-2 mx-n1 px-2 py-1 w-100 bg-100 rounded": true };
    }

    onClickCancelEditing() {
        this.state.editingDescription = false;
        this.state.editingDescriptionText = "";
    }

    /** @param {KeyboardEvent} ev */
    onKeydownDescriptionTextarea(ev) {
        if (ev.key === "Enter") {
            this.updateThreadDescription();
        }
        if (ev.key === "Escape") {
            this.props.close();
            ev.stopPropagation();
        }
    }

    startEdition() {
        this.state.editingDescription = true;
        this.state.editingDescriptionText = this.props.thread.description || "";
    }

    async updateThreadDescription() {
        this.state.editingDescription = false;
        this.props.close();
        const newDescription = this.state.editingDescriptionText.trim();
        if (!newDescription && !this.props.thread.description) {
            return;
        }
        if (newDescription !== this.props.thread.description) {
            await this.props.thread.channel.notifyDescriptionToServer(newDescription);
        }
    }
}
