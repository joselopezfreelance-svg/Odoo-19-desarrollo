import { test, describe, expect } from "@odoo/hoot";
import { getFilledOrder, setupPosEnv } from "../utils";
import { definePosModels } from "../data/generate_model_definitions";

definePosModels();

const createPaymentLine = (store, order, paymentMethod, data = {}) =>
    store.models["pos.payment"].create({
        amount: 10,
        payment_method_id: paymentMethod.id,
        pos_order_id: order.id,
        ...data,
    });

describe("pos.payment", () => {
    describe("setPaymentStatus", () => {
        test("done", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline1 = createPaymentLine(store, order, card);
            const paymentline2 = createPaymentLine(store, order, card);
            const paymentline3 = createPaymentLine(store, order, card);

            // Assert
            paymentline1.payment_status = "waiting";
            paymentline1.setPaymentStatus("done");
            expect(paymentline1.payment_status).toBe("done");
            expect(paymentline1.canBeReversed).toBe(false);

            // Transform card to terminal payment method
            card.payment_method_type = "terminal";
            card.payment_provider = "test_provider";
            card.payment_interface = { supports_reversals: false };
            paymentline2.payment_status = "waiting";
            paymentline2.setPaymentStatus("done");
            expect(paymentline2.payment_status).toBe("done");
            expect(paymentline2.canBeReversed).toBe(false);

            // Transform card to terminal payment method that supports reversals
            card.payment_interface = { supports_reversals: true };
            paymentline3.payment_status = "waiting";
            paymentline3.setPaymentStatus("done");
            expect(paymentline3.payment_status).toBe("done");
            expect(paymentline3.canBeReversed).toBe(true);
        });

        test("reversed", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline = createPaymentLine(store, order, card);

            // Assert
            card.payment_method_type = "terminal";
            card.payment_provider = "test_provider";
            card.payment_interface = { supports_reversals: true };
            paymentline.payment_status = "reversing";
            paymentline.canBeReversed = true;
            paymentline.setPaymentStatus("reversed");
            expect(paymentline.payment_status).toBe("reversed");
            expect(paymentline.canBeReversed).toBe(false);
        });

        test("retry", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline = createPaymentLine(store, order, card);

            // Assert
            card.payment_method_type = "terminal";
            card.payment_provider = "test_provider";
            paymentline.payment_status = "waiting";
            paymentline.canBeReversed = true;
            paymentline.setPaymentStatus("retry");
            expect(paymentline.payment_status).toBe("retry");
            expect(paymentline.canBeReversed).toBe(true);
        });

        test("waiting", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline = createPaymentLine(store, order, card);

            // Assert
            card.payment_method_type = "terminal";
            card.payment_provider = "test_provider";
            paymentline.payment_status = "pending";
            paymentline.canBeReversed = true;
            paymentline.setPaymentStatus("waiting");
            expect(paymentline.payment_status).toBe("waiting");
            expect(paymentline.canBeReversed).toBe(true);
        });

        test("reversing", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const card = store.models["pos.payment.method"].get(2);

            // Create paymentlines
            const paymentline = createPaymentLine(store, order, card);

            // Assert
            card.payment_method_type = "terminal";
            card.payment_provider = "test_provider";
            paymentline.payment_status = "done";
            paymentline.canBeReversed = true;
            paymentline.setPaymentStatus("reversing");
            expect(paymentline.payment_status).toBe("reversing");
            expect(paymentline.canBeReversed).toBe(true);
        });
    });

    test("handlePaymentResponse", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);

        // Create paymentlines
        const paymentline1 = createPaymentLine(store, order, card);
        const paymentline2 = createPaymentLine(store, order, card);

        // Assert
        const result1 = paymentline1.handlePaymentResponse(true);
        expect(result1).toBe(true);
        expect(paymentline1.payment_status).toBe("done");

        const result2 = paymentline2.handlePaymentResponse(false);
        expect(result2).toBe(false);
        expect(paymentline2.payment_status).toBe("retry");
    });

    test("handlePaymentCancelResponse", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);

        // Create paymentlines
        const paymentline1 = createPaymentLine(store, order, card, {
            payment_status: "waiting",
        });
        const paymentline2 = createPaymentLine(store, order, card, {
            payment_status: "waiting",
        });
        const paymentline3 = createPaymentLine(store, order, card, {
            payment_status: "waiting",
        });
        const paymentline4 = createPaymentLine(store, order, card, {
            payment_status: "waiting",
        });

        // Assert
        const result1 = paymentline1.handlePaymentCancelResponse(true);
        expect(result1).toBe(true);
        expect(paymentline1.payment_status).toBe("retry");

        const result2 = paymentline2.handlePaymentCancelResponse(false);
        expect(result2).toBe(false);
        expect(paymentline2.payment_status).toBe("waiting");

        card.payment_method_type = "terminal";
        card.payment_provider = "test_provider";
        const result3 = paymentline3.handlePaymentCancelResponse(true);
        expect(result3).toBe(true);
        expect(paymentline3.payment_status).toBe("retry");

        const result4 = paymentline4.handlePaymentCancelResponse(false);
        expect(result4).toBe(false);
        expect(paymentline4.payment_status).toBe("waitingCustomerAction");
    });

    test("handlePaymentReversalResponse", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);

        // Create paymentlines
        const paymentline1 = createPaymentLine(store, order, card, {
            payment_status: "waiting",
            canBeReversed: true,
        });
        const paymentline2 = createPaymentLine(store, order, card, {
            payment_status: "waiting",
            canBeReversed: true,
        });

        // Assert
        const result1 = paymentline1.handlePaymentReversalResponse(true);
        expect(result1).toBe(true);
        expect(paymentline1.amount).toBe(0);
        expect(paymentline1.payment_status).toBe("reversed");
        expect(paymentline1.canBeReversed).toBe(false);

        const result2 = paymentline2.handlePaymentReversalResponse(false);
        expect(result2).toBe(false);
        expect(paymentline2.amount).toBe(10);
        expect(paymentline2.payment_status).toBe("done");
        expect(paymentline2.canBeReversed).toBe(false);
    });
});

describe("QR Customer Display", () => {
    test("sendQRToCustomerDisplay", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);

        // Create paymentlines
        const paymentline = createPaymentLine(store, order, card, {
            payment_status: "waitingCustomerAction",
        });

        // Assert
        paymentline.sendQRToCustomerDisplay();
        expect(paymentline.qrPaymentData).toBeEmpty();

        paymentline.sendQRToCustomerDisplay("azerty");
        expect(paymentline.qrPaymentData).toEqual({
            qrCode: "azerty",
            name: "Card",
            amount: "$\u00a010.00",
        });
    });

    test("closeQRCustomerDisplay", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const card = store.models["pos.payment.method"].get(2);

        // Create paymentlines
        const paymentline = createPaymentLine(store, order, card, {
            payment_status: "done",
        });

        // Assert
        paymentline.qrPaymentData = {
            qrCode: "azerty",
            name: "Card",
            amount: "$\u00a010.00",
        };
        paymentline.closeQRCustomerDisplay();
        expect(paymentline.qrPaymentData).toBeEmpty();
    });
});
