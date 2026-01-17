import { registry } from "@web/core/registry";
import { Base } from "./related_models";

export class PosPrinter extends Base {
    static pythonModel = "pos.printer";

    initState() {
        super.initState();
        this.uiState = {
            action: null,
        };
    }

    get config() {
        return this.models["pos.config"].get(odoo.pos_config_id);
    }

    /**
     * This method needs pos_ticket_printer service to be loaded. This
     * service will add an instance to this._action.
     */
    async print(image, showDialog = true) {
        if (!this._action) {
            throw new Error("Not implemented");
        }

        return await this._action.print(image, showDialog);
    }

    async openCashBox(action) {
        return await this._action.openCashbox(action);
    }
}

registry.category("pos_available_models").add(PosPrinter.pythonModel, PosPrinter);
