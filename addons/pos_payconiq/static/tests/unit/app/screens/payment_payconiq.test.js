import { test, expect, describe, destroy, animationFrame } from "@odoo/hoot";
import { setupPosEnv, getFilledOrder } from "@point_of_sale/../tests/unit/utils";
import { definePosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";
import { click } from "@odoo/hoot-dom";
import { ConfirmationDialog } from "@web/core/confirmation_dialog/confirmation_dialog";
import { mountWithCleanup, patchWithCleanup } from "@web/../tests/web_test_helpers";
import { ORM } from "@web/core/orm_service";

definePosModels();

const createPaymentLine = (store, order, paymentMethod, data) => {
    const payload = {
        amount: 10,
        payment_status: "pending",
        payment_method_id: paymentMethod.id,
        pos_order_id: order.id,
        ...data,
    };
    return store.models["pos.payment"].create(payload);
};

const activateMountingDialogs = async (env) => {
    const dialog = await mountWithCleanup(ConfirmationDialog, {
        env,
        props: {
            title: "Title",
            body: "Body",
            confirm: () => false,
            cancel: () => true,
            dismiss: () => false,
            close: () => {},
        },
    });
    destroy(dialog);
    await animationFrame();
};

describe("sendPaymentRequest", () => {
    test("sticker already in use", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const sticker = store.models["pos.payment.method"].get(5);

        // Create paymentlines
        createPaymentLine(store, order, sticker, {
            payconiq_id: "payconiq_1",
            payment_status: "waitingCustomerAction",
        });
        const paymentlineSticker2 = createPaymentLine(store, order, sticker);
        // Execute
        const result = await paymentlineSticker2.payment_interface.sendPaymentRequest(
            paymentlineSticker2.uuid
        );

        // Assert
        expect(result).toBe(false);
        expect(paymentlineSticker2.payment_status).toBe("pending");
        expect(paymentlineSticker2.payconiq_id).toBeEmpty();
    });

    test("failed to create payconiq payment", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);

        const display = store.models["pos.payment.method"].get(4);
        const sticker = store.models["pos.payment.method"].get(5);

        // Create paymentlines
        const paymentlineDisplay = createPaymentLine(store, order, display, { amount: -1 });
        const paymentlineSticker = createPaymentLine(store, order, sticker, { amount: -1 });
        const paymentlines = [paymentlineDisplay, paymentlineSticker];

        // Execute
        for (const paymentline of paymentlines) {
            let failed = false;
            try {
                await paymentline.payment_interface.sendPaymentRequest(paymentline.uuid);
            } catch {
                failed = true;
            }

            expect(failed).toBe(true);
            expect(paymentline.payment_status).toBe("waiting"); // <-- Consequence failure handled by the parent call
            expect(paymentline.payconiq_id).toBeEmpty();
            if (paymentline.id === paymentlineDisplay.id) {
                expect(paymentline.qrPaymentData).toBeEmpty();
            }
        }
    });

    test("success to create payconiq payment", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);

        const display = store.models["pos.payment.method"].get(4);
        const sticker = store.models["pos.payment.method"].get(5);

        // Create paymentlines
        const paymentlineDisplay = createPaymentLine(store, order, display);
        const paymentlineSticker = createPaymentLine(store, order, sticker);
        const paymentlines = [paymentlineDisplay, paymentlineSticker];

        // Execute
        for (const paymentline of paymentlines) {
            const result = await paymentline.payment_interface.sendPaymentRequest(paymentline.uuid);
            expect(result).toBe(true);

            expect(paymentline.payment_status).toBe("waitingCustomerAction");
            expect(paymentline.payconiq_id).toBe("payconiq_" + paymentline.id);
            if (paymentline.id === paymentlineDisplay.id) {
                expect(paymentline.qrPaymentData).toEqual({
                    qrCode: "https://example.com/qrcode/payconiq_" + paymentline.id,
                    name: paymentline.payment_method_id.name,
                    amount: "$\u00a010.00",
                });
            }
        }
    });
});

describe("sendPaymentCancel", () => {
    describe("payment already initiated by the customer", () => {
        test("abort cancellation (OK)", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const display = store.models["pos.payment.method"].get(4);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const paymentlineDisplay = createPaymentLine(store, order, display, {
                payconiq_id: "payconiq_1",
                payment_status: "identified",
            });
            paymentlineDisplay.qrPaymentData = {
                qrCode: "https://example.com/qrcode/payconiq_1",
                name: paymentlineDisplay.payment_method_id.name,
                amount: "$\u00a010.00",
            };
            const paymentlineSticker = createPaymentLine(store, order, sticker, {
                payconiq_id: "payconiq_2",
                payment_status: "identified",
            });
            const paymentlines = [paymentlineDisplay, paymentlineSticker];

            // Execute
            await activateMountingDialogs(store.env);
            for (const paymentline of paymentlines) {
                const promiseResult = paymentline.payment_interface.sendPaymentCancel(
                    order,
                    paymentline.uuid
                );

                // Click on 'OK' button
                await animationFrame();
                await click(".modal-footer .btn-primary");

                const result = await promiseResult;
                expect(result).toBe(false);

                // The parent call manages status updates --> nothing changes here
                expect(paymentline.payment_status).toBe("identified");
                if (paymentline.id === paymentlineDisplay.id) {
                    expect(paymentline.qrPaymentData).toEqual({
                        qrCode: "https://example.com/qrcode/payconiq_1",
                        name: paymentline.payment_method_id.name,
                        amount: "$\u00a010.00",
                    });
                }
            }
        });

        test("Force cancel", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const display = store.models["pos.payment.method"].get(4);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const paymentlineDisplay = createPaymentLine(store, order, display, {
                payconiq_id: "payconiq_1",
                payment_status: "identified",
            });
            paymentlineDisplay.qrPaymentData = {
                qrCode: "https://example.com/qrcode/payconiq_1",
                name: paymentlineDisplay.payment_method_id.name,
                amount: "$\u00a010.00",
            };
            const paymentlineSticker = createPaymentLine(store, order, sticker, {
                payconiq_id: "payconiq_2",
                payment_status: "identified",
            });
            const paymentlines = [paymentlineDisplay, paymentlineSticker];

            // Execute
            await activateMountingDialogs(store.env);
            for (const paymentline of paymentlines) {
                const promiseResult = paymentline.payment_interface.sendPaymentCancel(
                    order,
                    paymentline.uuid
                );

                // Click on 'Force cancel' button
                await animationFrame();
                await click(".modal-footer .btn-secondary");

                const result = await promiseResult;
                expect(result).toBe(true);

                // The parent call manages status updates --> nothing changes here
                expect(paymentline.payment_status).toBe("identified");
                if (paymentline.id === paymentlineDisplay.id) {
                    expect(paymentline.qrPaymentData).toEqual({
                        qrCode: "https://example.com/qrcode/payconiq_1",
                        name: paymentline.payment_method_id.name,
                        amount: "$\u00a010.00",
                    });
                }
            }
        });
    });

    test("failed to cancel payconiq payment", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const display = store.models["pos.payment.method"].get(4);
        const sticker = store.models["pos.payment.method"].get(5);

        // Create paymentlines
        const paymentlineDisplay = createPaymentLine(store, order, display, {
            payconiq_id: "failed",
            payment_status: "waitingCustomerAction",
        });
        paymentlineDisplay.qrPaymentData = {
            qrCode: "https://example.com/qrcode/failed",
            name: paymentlineDisplay.payment_method_id.name,
            amount: "$\u00a010.00",
        };
        const paymentlineSticker = createPaymentLine(store, order, sticker, {
            payconiq_id: "failed",
            payment_status: "waitingCustomerAction",
        });
        const paymentlines = [paymentlineDisplay, paymentlineSticker];

        patchWithCleanup(ORM.prototype, {
            call(model, method, args = [], kwargs = {}) {
                if (model === "pos.payment.method") {
                    // --- Cancel Payconiq Payment ---
                    if (method === "cancel_payconiq_payment") {
                        const message = "Failed to cancel payment";
                        const error = new Error("Failed to cancel payment");
                        error.data = { message };
                        throw error;
                    }
                }
                return super.call(model, method, args, kwargs);
            },
        });

        // Execute
        for (const paymentline of paymentlines) {
            const result = await paymentline.payment_interface.sendPaymentCancel(
                order,
                paymentline.uuid
            );

            expect(result).toBe(true); // Payconiq cancellation errors are not blocking the POS flow

            // The parent call manages status updates --> nothing changes here
            expect(paymentline.payment_status).toBe("waitingCustomerAction");
            if (paymentline.id === paymentlineDisplay.id) {
                expect(paymentline.qrPaymentData).toEqual({
                    qrCode: "https://example.com/qrcode/failed",
                    name: paymentline.payment_method_id.name,
                    amount: "$\u00a010.00",
                });
            }
        }
    });

    describe("failed to cancel payconiq payment due to ERR: 422", () => {
        test("block flow", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const display = store.models["pos.payment.method"].get(4);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const paymentlineDisplay = createPaymentLine(store, order, display, {
                payconiq_id: "failed_422",
                payment_status: "waitingCustomerAction",
            });
            paymentlineDisplay.qrPaymentData = {
                qrCode: "https://example.com/qrcode/failed_422",
                name: paymentlineDisplay.payment_method_id.name,
                amount: "$\u00a010.00",
            };
            const paymentlineSticker = createPaymentLine(store, order, sticker, {
                payconiq_id: "failed_422",
                payment_status: "waitingCustomerAction",
            });
            const paymentlines = [paymentlineDisplay, paymentlineSticker];

            patchWithCleanup(ORM.prototype, {
                call(model, method, args = [], kwargs = {}) {
                    if (model === "pos.payment.method") {
                        // --- Cancel Payconiq Payment ---
                        if (method === "cancel_payconiq_payment") {
                            const message = "Payconiq Error (ERR: 422 - PAYMENT_NOT_PENDING)";
                            const error = new Error("Failed to cancel payment");
                            error.data = { message };
                            throw error;
                        }
                    }
                    return super.call(model, method, args, kwargs);
                },
            });

            // Execute
            await activateMountingDialogs(store.env);
            for (const paymentline of paymentlines) {
                const promiseResult = paymentline.payment_interface.sendPaymentCancel(
                    order,
                    paymentline.uuid
                );

                // Click on 'OK' button
                await animationFrame();
                await click(".modal-footer .btn-primary");

                const result = await promiseResult;
                expect(result).toBe(false);

                // The parent call manages status updates --> nothing changes here
                expect(paymentline.payment_status).toBe("waitingCustomerAction");
                if (paymentline.id === paymentlineDisplay.id) {
                    expect(paymentline.qrPaymentData).toEqual({
                        qrCode: "https://example.com/qrcode/failed_422",
                        name: paymentline.payment_method_id.name,
                        amount: "$\u00a010.00",
                    });
                }
            }
        });

        test("force cancel", async () => {
            // Setup pos
            const store = await setupPosEnv();
            const order = await getFilledOrder(store);
            const display = store.models["pos.payment.method"].get(4);
            const sticker = store.models["pos.payment.method"].get(5);

            // Create paymentlines
            const paymentlineDisplay = createPaymentLine(store, order, display, {
                payconiq_id: "failed_422",
                payment_status: "waitingCustomerAction",
            });
            paymentlineDisplay.qrPaymentData = {
                qrCode: "https://example.com/qrcode/failed_422",
                name: paymentlineDisplay.payment_method_id.name,
                amount: "$\u00a010.00",
            };
            const paymentlineSticker = createPaymentLine(store, order, sticker, {
                payconiq_id: "failed_422",
                payment_status: "waitingCustomerAction",
            });
            const paymentlines = [paymentlineDisplay, paymentlineSticker];

            patchWithCleanup(ORM.prototype, {
                call(model, method, args = [], kwargs = {}) {
                    if (model === "pos.payment.method") {
                        // --- Cancel Payconiq Payment ---
                        if (method === "cancel_payconiq_payment") {
                            const message = "Payconiq Error (ERR: 422 - PAYMENT_NOT_PENDING)";
                            const error = new Error("Failed to cancel payment");
                            error.data = { message };
                            throw error;
                        }
                    }
                    return super.call(model, method, args, kwargs);
                },
            });

            // Execute
            await activateMountingDialogs(store.env);
            for (const paymentline of paymentlines) {
                const promiseResult = paymentline.payment_interface.sendPaymentCancel(
                    order,
                    paymentline.uuid
                );

                // Click on 'Force cancel' button
                await animationFrame();
                await click(".modal-footer .btn-secondary");

                const result = await promiseResult;
                expect(result).toBe(true);

                // The parent call manages status updates --> nothing changes here
                expect(paymentline.payment_status).toBe("waitingCustomerAction");
                if (paymentline.id === paymentlineDisplay.id) {
                    expect(paymentline.qrPaymentData).toEqual({
                        qrCode: "https://example.com/qrcode/failed_422",
                        name: paymentline.payment_method_id.name,
                        amount: "$\u00a010.00",
                    });
                }
            }
        });
    });

    test("success to cancel payconiq payment", async () => {
        // Setup pos
        const store = await setupPosEnv();
        const order = await getFilledOrder(store);
        const display = store.models["pos.payment.method"].get(4);
        const sticker = store.models["pos.payment.method"].get(5);

        // Create paymentlines
        const paymentlineDisplay = createPaymentLine(store, order, display, {
            payconiq_id: "payconiq_1",
            payment_status: "waitingCustomerAction",
        });
        paymentlineDisplay.qrPaymentData = {
            qrCode: "https://example.com/qrcode/payconiq_1",
            name: paymentlineDisplay.payment_method_id.name,
            amount: "$\u00a010.00",
        };
        const paymentlineSticker = createPaymentLine(store, order, sticker, {
            payconiq_id: "payconiq_2",
            payment_status: "waitingCustomerAction",
        });
        const paymentlines = [paymentlineDisplay, paymentlineSticker];

        // Execute
        for (const paymentline of paymentlines) {
            const result = await paymentline.payment_interface.sendPaymentCancel(
                order,
                paymentline.uuid
            );
            expect(result).toBe(true);

            // The parent call manages status updates --> nothing changes here
            expect(paymentline.payment_status).toBe("waitingCustomerAction");
            if (paymentline.id === paymentlineDisplay.id) {
                expect(paymentline.qrPaymentData).toEqual({
                    qrCode: "https://example.com/qrcode/payconiq_1",
                    name: paymentlineDisplay.payment_method_id.name,
                    amount: "$\u00a010.00",
                });
            }
        }
    });
});
