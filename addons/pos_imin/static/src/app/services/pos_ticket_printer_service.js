import { patch } from "@web/core/utils/patch";
import { PosTicketPrinterService } from "@point_of_sale/app/services/pos_ticket_printer_service";
import { IminPrinterAdapter } from "../utils/imin_printer";
import { logPosMessage } from "@point_of_sale/app/utils/pretty_console_log";

const CONSOLE_COLOR = "#28ffeb";

patch(PosTicketPrinterService.prototype, {
    setup() {
        super.setup(...arguments);

        if (this.config.other_devices) {
            this.detectIminPrinter();
        }
    },
    // FIXME - adapt rest of the code
    async detectIminPrinter() {
        try {
            const iminPrinterAdapter = new IminPrinterAdapter({
                fallbackPrinter: this.printer.device,
            });

            const isAvailable = await iminPrinterAdapter.isAvailable();
            if (isAvailable) {
                this.iminPrinterAdapter = iminPrinterAdapter; // Store the adapter for later use
                this.printer.device = this.iminPrinterAdapter;
                await this.iminPrinterAdapter.connect();
            }
        } catch (error) {
            logPosMessage(
                "PosTicketPrinterService",
                "detectIminPrinter",
                "Unable to detect Imin printer: " + error.message,
                CONSOLE_COLOR,
                [error]
            );
        }
    },
});
