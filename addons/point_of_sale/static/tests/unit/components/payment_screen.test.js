import { test, expect, animationFrame } from "@odoo/hoot";
import { mountWithCleanup } from "@web/../tests/web_test_helpers";
import { setupPosEnv, getFilledOrder, expectFormattedPrice } from "../utils";
import { definePosModels } from "../data/generate_model_definitions";
import { queryOne } from "@odoo/hoot-dom";
import { PaymentScreen } from "@point_of_sale/app/screens/payment_screen/payment_screen";

definePosModels();

test("Change always incl", async () => {
    const store = await setupPosEnv();
    const order = await getFilledOrder(store);
    const firstPm = store.models["pos.payment.method"].getFirst();
    order.config.iface_tax_included = "total";
    const comp = await mountWithCleanup(PaymentScreen, {
        props: { orderUuid: order.uuid },
    });
    await comp.addNewPaymentLine(firstPm);
    order.payment_ids[0].setAmount(20);
    await animationFrame();
    const total = queryOne(".amount");
    expectFormattedPrice(total.attributes.amount.value, "$ -2.15");
    order.config.iface_tax_included = "subtotal";
    await animationFrame();
    const subtotal = queryOne(".amount");
    expectFormattedPrice(subtotal.attributes.amount.value, "$ -2.15");
});

test("showPaymentMethod", async () => {
    const store = await setupPosEnv();
    const order = await getFilledOrder(store);
    const pm = store.models["pos.payment.method"].getFirst();
    const comp = await mountWithCleanup(PaymentScreen, { props: { orderUuid: order.uuid } });

    store.cashier._role = "minimal";
    pm.type = "pay_later";
    expect(comp.showPaymentMethod(pm)).toBe(false);

    store.cashier._role = "admin";
    order.is_refund = false;
    expect(comp.showPaymentMethod(pm)).toBe(true);

    order.is_refund = true;
    pm.payment_interface = null;
    expect(comp.showPaymentMethod(pm)).toBe(true);

    pm.payment_interface = { supports_refunds: true };
    expect(comp.showPaymentMethod(pm)).toBe(true);

    pm.payment_interface = { supports_refunds: false };
    expect(comp.showPaymentMethod(pm)).toBe(false);
});
