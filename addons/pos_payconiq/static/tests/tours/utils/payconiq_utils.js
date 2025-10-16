/* global posmodel */

import * as PaymentScreen from "@point_of_sale/../tests/pos/tours/utils/payment_screen_util";
import * as Dialog from "@point_of_sale/../tests/generic_helpers/dialog_util";

/* ------------------------------- GENERIC WAIT ------------------------------ */
export function wait(delay) {
    return {
        content: `wait for ${delay} ms`,
        trigger: "body",
        run: async () => await new Promise((resolve) => setTimeout(resolve, delay)),
    };
}

/* ----------------------------- PAYMENT ACTIONS ---------------------------- */
export function clickSendPayment() {
    return {
        content: "click send payment button",
        trigger: ".paymentline_status .send_payment_request",
        run: "click",
    };
}
export function clickCancelPayment() {
    return {
        content: "click cancel payment button",
        trigger: ".paymentline_status .send_payment_cancel",
        run: "click",
    };
}
export function clickForceDonePayment() {
    return {
        content: "click force done payment button",
        trigger: ".paymentline_status .send_force_done",
        run: "click",
    };
}

export function mockCallbackPayconic(status, fromEnd = 1) {
    return [
        wait(200),
        {
            content: "mock scan QR code",
            trigger: ".paymentline",
            run: async () => {
                const orm = posmodel.env.services.orm;
                const response = await orm.searchRead("pos.payment", [], ["payconiq_id"], {
                    limit: fromEnd,
                    order: "id desc",
                });
                if (!response || response.length < fromEnd) {
                    throw new Error("Not enough Payconiq payments found to mock scan QR code");
                }

                fetch("/webhook/payconiq", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        paymentId: response[fromEnd - 1].payconiq_id,
                        status: status,
                    }),
                });
            },
        },
        wait(200),
    ].flat();
}

/* --------------------------- PAYMENT LINE STATUS -------------------------- */
export function pendingPaymentline() {
    return {
        content: `check if paymentline.payment_status === 'pending'`,
        trigger: `.paymentline_status .paymentline_status_title:contains('Payment request pending')`,
    };
}
export function retryPaymentline() {
    return {
        content: `check if paymentline.payment_status === 'retry'`,
        trigger: `.paymentline_status .paymentline_status_title:contains('Transaction cancelled')`,
    };
}
export function waitingCustomerActionQr() {
    return {
        content: `check if paymentline.payment_status === 'waitingCustomerAction'`,
        trigger: `.paymentline_status .paymentline_status_title:contains('Waiting for the customer to scan the QR Code')`,
    };
}
export function identifiedQr() {
    return {
        content: `check if paymentline.payment_status === 'identified'`,
        trigger: `.paymentline_status .paymentline_status_title:contains('Waiting for the customer to complete the payment')`,
    };
}
export function donePaymentline() {
    return {
        content: `check if paymentline.payment_status === 'done'`,
        trigger: `.paymentline_status .paymentline_status_title:contains('Payment Successful')`,
    };
}

/* --------------------------- SIMULTANEOUS ORDERS -------------------------- */
export function clickNewOrder() {
    return {
        content: "click new order button",
        trigger: ".pos-leftheader .list-plus-btn",
        run: "click",
    };
}

export function clickOrder(number) {
    return {
        content: `click order ${number}`,
        trigger: `.pos-leftheader .list-container-items .floating-order-container > button:contains('${number}')`,
        run: "click",
    };
}

export function clickPaymentMethodEditAmount(method, amount, send = true) {
    const steps = [
        PaymentScreen.clickPaymentMethod(method),
        Dialog.confirm("Close", ".cancel-button"),
        clickCancelPayment(),
        PaymentScreen.enterPaymentLineAmount(method, amount),
    ];
    if (send) {
        steps.push(clickSendPayment());
    }
    return steps.flat();
}
