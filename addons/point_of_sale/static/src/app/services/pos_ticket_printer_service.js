import { registry } from "@web/core/registry";
import { EpsonPrinter } from "../utils/printer/epson_printer";
import { GeneratePrinterData } from "../utils/printer/generate_printer_data";
import { RetryPrintPopup } from "../components/popups/retry_print_popup/retry_print_popup";
import { _t } from "@web/core/l10n/translation";
import { renderToElement } from "@web/core/utils/render";
import { toCanvas } from "../utils/html-to-image";

export const posTicketPrinterService = {
    dependencies: ["dialog", "pos_data", "notification"],
    start(env, dependencies) {
        return new PosTicketPrinterService(env, dependencies);
    },
};

export class PosTicketPrinterService {
    constructor(...args) {
        this.setup(...args);
    }

    setup(env, { dialog, pos_data, notification }) {
        this.env = env;
        this.dialog = dialog;
        this.notification = notification;
        this.data = pos_data;
        this.initPrinters();
    }

    get useLna() {
        const printers = [...this.preparationPrinters, ...this.receiptPrinters];
        return printers.find((p) => p.use_lna);
    }

    get config() {
        return this.data.models["pos.config"].get(odoo.pos_config_id);
    }

    get session() {
        return this.data.models["pos.session"].get(odoo.pos_session_id);
    }

    get receiptPrinters() {
        return this.config.receipt_printer_ids;
    }

    get preparationPrinters() {
        return this.config.preparation_printer_ids;
    }

    async printSaleDetailsReceipt() {
        const generator = new GeneratePrinterData(this.data.models);
        const saleDetails = await this.data.call(
            "report.point_of_sale.report_saledetails",
            "get_sale_details",
            [false, false, false, [this.session.id]]
        );
        const data = generator.generateSaleDetailsData(saleDetails);
        const image = await this.generateImage("point_of_sale.pos_sale_details_receipt", data);
        return await this.config.default_receipt_printer_id.print(image);
    }

    async printTipReceipt({ order, name }) {
        const generator = new GeneratePrinterData(this.data.models, order);
        const data = generator.generateTipData(name);
        const image = await this.generateImage("point_of_sale.pos_tip_receipt", data);
        return await this.config.default_receipt_printer_id.print(image);
    }

    async printCashMoveReceipt({ reason, translatedType, order, formattedAmount }) {
        const generator = new GeneratePrinterData(this.data.models, order);
        const data = generator.generateCashMoveData({
            reason,
            translatedType,
            formattedAmount,
        });
        const image = await this.generateImage("point_of_sale.pos_cash_move_receipt", data);
        return await this.config.default_receipt_printer_id.print(image);
    }

    async printReceipt({ basic = false, order, printBillActionTriggered = false } = {}) {
        const image = this.generateOrderImage(order, basic);
        const result = await this.config.default_receipt_printer_id.print(image);
        if (!printBillActionTriggered && result) {
            const count = order.nb_print ? order.nb_print + 1 : 1;
            if (order.isSynced) {
                const wasDirty = order.isDirty();
                await this.data.write("pos.order", [order.id], { nb_print: count });
                if (!wasDirty) {
                    order._dirty = false;
                }
            } else {
                order.nb_print = count;
            }
        } else if (!order.nb_print) {
            order.nb_print = 0;
        }

        if (result?.warningCode) {
            this.displayPrinterWarning(result, _t("Receipt Printer"));
        }

        return result;
    }

    async printChanges(order, opts, printers = this.config.preparation_printer_ids) {
        let isPrinted = false;
        const unsuccessfulPrints = [];
        const retryPrinters = new Set();

        for (const printer of printers) {
            const template = "point_of_sale.pos_order_change_receipt";
            const generator = new GeneratePrinterData(this.data.models, order);
            const categoryIds = new Set(printer.product_categories_ids.map((c) => c.id));
            const changes = generator.generatePreparationData(categoryIds, opts);
            for (const ticket of changes) {
                const image = await this.generateImage(template, ticket);
                const result = printer._action.print(image, false);
                if (result.successful) {
                    isPrinted = true;
                }

                if (!result.successful) {
                    retryPrinters.add(printer);
                    unsuccessfulPrints.push(printer.config.name + ": " + result.message.body);
                } else if (result.warningCode) {
                    this.displayPrinterWarning(result, printer.config.name);
                }
            }
        }

        if (unsuccessfulPrints.length) {
            const failedReceipts = unsuccessfulPrints.join("\n");
            this.dialog.add(RetryPrintPopup, {
                message: failedReceipts,
                canRetry: true,
                retry: () => {
                    this.printChanges(order, opts, retryPrinters);
                },
            });
        }

        return isPrinted;
    }

    displayPrinterWarning(printResult, printerName) {
        let notification;
        if (printResult.warningCode === "ROLL_PAPER_HAS_ALMOST_RUN_OUT") {
            notification = _t("%s almost runs out of paper.", printerName);
        }
        if (notification) {
            this.notification.add(notification, {
                type: "warning",
            });
        }
    }

    /**
     * In order to be able to start printing directly from a printer
     * instance, we add a link to this service in the printer instance
     * states.
     */
    initPrinters() {
        const printers = [...this.preparationPrinters, ...this.receiptPrinters];
        for (const printer of printers) {
            const action = this.createPrinterInstance(printer);
            printer._action = action;
        }
    }

    createPrinterInstance(printer) {
        if (printer.printer_type === "epson_epos") {
            return new EpsonPrinter({ printer, dialog: this.dialog });
        }
    }

    /**
     * Helpers
     */
    async generateImage(template, data) {
        const container = document.getElementById("receipt-iframe-container");
        const iframe = document.createElement("iframe");
        const el = renderToElement(template, data);
        iframe.style.width = "100%";
        iframe.style.height = "100%";
        iframe.style.border = "none";
        iframe.srcdoc = el.outerHTML;
        container.appendChild(iframe);

        // Wait for iframe to be ready
        await new Promise((resolve) => (iframe.onload = resolve));
        const doc = iframe.contentDocument || iframe.contentWindow.document;
        const iframeEl = doc.getElementById("pos-receipt");
        const sizes = iframeEl.getBoundingClientRect();
        try {
            return await toCanvas(iframeEl, {
                backgroundColor: "#ffffff",
                height: Math.ceil(sizes.height),
                width: Math.ceil(sizes.width),
                pixelRatio: 1,
            });
        } finally {
            iframe.remove();
        }
    }

    async generateOrderImage(order, basicReceipt = false) {
        const generator = new GeneratePrinterData(this.data.models, order, basicReceipt);
        const data = generator.generateReceiptData();
        return await this.generateImage("point_of_sale.pos_order_receipt", data);
    }

    printWeb(image) {
        window.print(image);
        return true;
    }
}

registry.category("services").add("pos_ticket_printer", posTicketPrinterService);
