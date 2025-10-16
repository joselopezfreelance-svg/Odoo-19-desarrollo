import { test, expect, describe } from "@odoo/hoot";
import { setupPosEnv, getFilledOrder } from "@point_of_sale/../tests/unit/utils";
import { definePosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";

definePosModels();

const createPaymentLine = (store, order, paymentMethod, data = {}) =>
    store.models["pos.payment"].create({
        amount: 10,
        payment_status: "pending",
        payconiq_id: "azertyuiop",
        payment_method_id: paymentMethod.id,
        pos_order_id: order.id,
        ...data,
    });

describe("setPaymentStatus", () => {
    test("waiting", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const display = store.models["pos.payment.method"].get(4);
        const sticker = store.models["pos.payment.method"].get(5);

        // Create paymentlines
        const paymentlineDisplay = createPaymentLine(store, order, display);
        const paymentlineSticker = createPaymentLine(store, order, sticker);

        // Assert
        paymentlineDisplay.setPaymentStatus("waiting");
        expect(paymentlineDisplay.payment_status).toBe("waiting");

        paymentlineSticker.setPaymentStatus("waiting");
        expect(paymentlineDisplay.payment_status).toBe("waiting");
    });

    test("retry & done", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const display = store.models["pos.payment.method"].get(4);
        const sticker = store.models["pos.payment.method"].get(5);

        // Create paymentlines
        const paymentlineDisplay = createPaymentLine(store, order, display);
        const paymentlineSticker = createPaymentLine(store, order, sticker);
        const statuses = ["retry", "done"];

        for (const status of statuses) {
            paymentlineDisplay.payment_status = "identified";
            paymentlineSticker.payment_status = "identified";

            // Assert
            paymentlineDisplay.setPaymentStatus(status);
            expect(paymentlineDisplay.payment_status).toBe(status);

            paymentlineSticker.setPaymentStatus(status);
            expect(paymentlineSticker.payment_status).toBe(status);
        }
    });
});

test("handlePaymentResponse", async () => {
    // Setup pos
    const store = await setupPosEnv();
    const order = await getFilledOrder(store);
    const display = store.models["pos.payment.method"].get(4);
    const sticker = store.models["pos.payment.method"].get(5);

    // Create paymentlines
    const paymentlineDisplay = createPaymentLine(store, order, display);
    const paymentlineSticker = createPaymentLine(store, order, sticker);

    // Assert
    paymentlineDisplay.payment_status = "waitingCustomerAction";
    const result1 = paymentlineDisplay.handlePaymentResponse(true);
    expect(result1).toBe(false);
    expect(paymentlineDisplay.payment_status).toBe("waitingCustomerAction");

    paymentlineSticker.payment_status = "waitingCustomerAction";
    const result2 = paymentlineSticker.handlePaymentResponse(false);
    expect(result2).toBe(false);
    expect(paymentlineSticker.payment_status).toBe("retry");
});
