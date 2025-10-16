import { test, expect } from "@odoo/hoot";
import { setupPosEnv, getFilledOrder } from "@point_of_sale/../tests/unit/utils";
import { definePosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";

definePosModels();

test("canSendPaymentline", async () => {
    // Setup pos
    const store = await setupPosEnv();
    const order = await getFilledOrder(store);
    const sticker1 = store.models["pos.payment.method"].get(5);
    const sticker2 = store.models["pos.payment.method"].get(6);

    // Create paymentline
    const createPaymentLine = (sticker) =>
        store.models["pos.payment"].create({
            amount: 10,
            payment_status: "pending",
            payconiq_id: "azertyuiop",
            payment_method_id: sticker.id,
            pos_order_id: order.id,
        });
    const line = createPaymentLine(sticker1);
    expect(order.canSendPaymentline(sticker1)).toBe(true);
    line.payment_status = "waitingCustomerAction";
    expect(order.canSendPaymentline(sticker1)).toBe(false);
    const sticker2Result = order.canSendPaymentline(sticker2);
    expect(sticker2Result).toBe(true);
});
