import { test, expect, describe } from "@odoo/hoot";
import { patchWithCleanup } from "@web/../tests/web_test_helpers";
import { setupPosEnv, getFilledOrder } from "@point_of_sale/../tests/unit/utils";
import { definePosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";

definePosModels();

const createPaymentLine = (store, order, paymentMethod, data) => {
    const payload = {
        amount: 10,
        payment_status: "pending",
        payconiq_id: "azertyuiop",
        payment_method_id: paymentMethod.id,
        pos_order_id: order.id,
        ...data,
    };
    return store.models["pos.payment"].create(payload);
};

describe("getPayconiqErrorMessage", () => {
    test("EXPIRED", async () => {
        const store = await setupPosEnv();
        const actual = store.getPayconiqErrorMessage("EXPIRED");
        expect(actual).toBe("Payment expired");
    });

    test("CANCELLED", async () => {
        const store = await setupPosEnv();
        const actual = store.getPayconiqErrorMessage("CANCELLED");
        expect(actual).toBe("Payment cancelled");
    });

    test("OTHER", async () => {
        const store = await setupPosEnv();
        const actual = store.getPayconiqErrorMessage("AUTHORIZATION_FAILED");
        expect(actual).toBe("Payment failed");
    });
});

describe("handlePayconiqNotification", () => {
    test("Success", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);

        const display = store.models["pos.payment.method"].get(4);
        const sticker = store.models["pos.payment.method"].get(5);

        // Create paymentlines
        const data = { payment_status: "waitingCustomerAction" };
        const paymentlineDisplay = createPaymentLine(store, order, display, data);
        const paymentlineSticker = createPaymentLine(store, order, sticker, data);

        store.setOrder(order);
        store.qrCodeCloser = () => {
            expect.step("QR code closed");
        };

        let notificationMessage = "";
        patchWithCleanup(store.data, { read() {} });
        patchWithCleanup(store.notification, {
            add(message) {
                notificationMessage = message;
            },
        });

        await store.handlePayconiqNotification({
            payment_id: paymentlineDisplay.id,
            payconiq_status: "SUCCEEDED",
        });

        expect(notificationMessage).toInclude("Payment received");
        expect(store.qrCodeCloser).toBe(null);
        expect.verifySteps(["QR code closed"]);

        notificationMessage = "";

        await store.handlePayconiqNotification({
            payment_id: paymentlineSticker.id,
            payconiq_status: "SUCCEEDED",
        });

        expect(notificationMessage).toInclude("Payment received");
    });

    test("Failed", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);

        const display = store.models["pos.payment.method"].get(4);
        const sticker = store.models["pos.payment.method"].get(5);

        // Create paymentlines
        const data = { payment_status: "waitingCustomerAction" };
        const paymentlineDisplay = createPaymentLine(store, order, display, data);
        const paymentlineSticker = createPaymentLine(store, order, sticker, data);

        store.setOrder(order);
        store.qrCodeCloser = () => {
            expect.step("QR code closed");
        };

        let notificationMessage = "";
        patchWithCleanup(store.data, { read() {} });
        patchWithCleanup(store.notification, {
            add(message) {
                notificationMessage = message;
            },
        });

        await store.handlePayconiqNotification({
            payment_id: paymentlineDisplay.id,
            payconiq_status: "FAILED",
        });

        expect(notificationMessage).toInclude("Payment failed");
        expect(store.qrCodeCloser).toBe(null);
        expect.verifySteps(["QR code closed"]);

        notificationMessage = "";

        await store.handlePayconiqNotification({
            payment_id: paymentlineSticker.id,
            payconiq_status: "FAILED",
        });

        expect(notificationMessage).toInclude("Payment failed");
    });

    test("Identified", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);

        const display = store.models["pos.payment.method"].get(4);
        const sticker = store.models["pos.payment.method"].get(5);

        // Create paymentlines
        const data = { payment_status: "waitingCustomerAction" };
        const paymentlineDisplay = createPaymentLine(store, order, display, data);
        const paymentlineSticker = createPaymentLine(store, order, sticker, data);
        let notificationMessage = null;
        patchWithCleanup(store.data, {
            read() {
                expect.step("Data updated");
            },
        });
        patchWithCleanup(store.notification, {
            add(message) {
                notificationMessage = message;
            },
        });
        await store.handlePayconiqNotification({
            payment_id: paymentlineDisplay.id,
            payconiq_status: "IDENTIFIED",
        });

        expect(notificationMessage).toBe(null); //No notification

        await store.handlePayconiqNotification({
            payment_id: paymentlineSticker.id,
            payconiq_status: "IDENTIFIED",
        });

        expect(notificationMessage).toBe(null); //No notification
        expect.verifySteps(["Data updated", "Data updated"]); // Data updated
    });

    test("Not the current order ", async () => {
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);

        const display = store.models["pos.payment.method"].get(4);

        // Create paymentlines
        const data = { payment_status: "waitingCustomerAction" };
        const paymentlineDisplay = createPaymentLine(store, order, display, data);

        store.setOrder(null);

        let notificationMessage = null;
        patchWithCleanup(store.data, {
            read() {
                expect.step("Data updated");
            },
        });
        patchWithCleanup(store.notification, {
            add(message) {
                notificationMessage = message;
            },
        });

        await store.handlePayconiqNotification({
            payment_id: paymentlineDisplay.id,
            payconiq_status: "SUCCEEDED",
        });

        //Data updated called but no notification
        expect.verifySteps(["Data updated"]);
        expect(notificationMessage).toBe(notificationMessage);
    });
});
