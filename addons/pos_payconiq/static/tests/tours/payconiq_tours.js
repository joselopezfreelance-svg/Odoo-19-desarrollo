import * as ProductScreen from "@point_of_sale/../tests/pos/tours/utils/product_screen_util";
import * as PaymentScreen from "@point_of_sale/../tests/pos/tours/utils/payment_screen_util";
import * as FeedbackScreen from "@point_of_sale/../tests/pos/tours/utils/feedback_screen_util";
import * as Numpad from "@point_of_sale/../tests/generic_helpers/numpad_util";
import * as Chrome from "@point_of_sale/../tests/pos/tours/utils/chrome_util";
import * as Dialog from "@point_of_sale/../tests/generic_helpers/dialog_util";
import * as Payconiq from "./utils/payconiq_utils.js";
import { registry } from "@web/core/registry";

const initOrder = () =>
    [
        ProductScreen.clickDisplayedProduct("Desk Pad"),
        Numpad.click("Price"),
        Numpad.enterValue("10"),
        Payconiq.wait(200),
        ProductScreen.clickPayButton(),
    ].flat();

const memo = {};
registry.category("web_tour.tours").add("payconiq_failed_to_create_payment", {
    steps: () =>
        [
            Chrome.startPoS(),
            Dialog.confirm("Open Register"),
            initOrder(),

            // Add a new payment line using Payconiq but the request return an error 401
            Payconiq.setupPayconiqErrorHttp(memo),
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            Payconiq.closePayconiqApiErrorDialog(401),
            PaymentScreen.hasActionState("retry"),

            // Retry to send the payment via the action state button
            PaymentScreen.clickRetryButton(),
            Payconiq.closePayconiqApiErrorDialog(401),
            Payconiq.teardownPayconiqErrorHttp(memo),

            // Delete the faulty payment line
            PaymentScreen.clickPaymentlineDelButton("Payconiq - Display", "10.00"),
        ].flat(),
});

registry.category("web_tour.tours").add("payconiq_can_send_request", {
    steps: () =>
        [
            Chrome.startPoS(),
            Dialog.confirm("Open Register"),
            initOrder(),

            // Order 1001 - Display [A]
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // Order 1001 - Display [B]
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // Order 1001 - Sticker 1 [C]
            PaymentScreen.clickPaymentMethod("Payconiq - Sticker 1"),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // ERROR + Not created => Order 1001 - Sticker 1 [D]
            PaymentScreen.clickPaymentMethod("Payconiq - Sticker 1"),
            Payconiq.closeStickerAlreadyInUseErrorDialog(),
            PaymentScreen.countPaymentlinesIs(3),

            // Cancel C and retry creating D
            PaymentScreen.clickPaymentline("Payconiq - Sticker 1", undefined, 3),
            PaymentScreen.clickCancelButton(),
            PaymentScreen.hasActionState("retry"),
            PaymentScreen.clickPaymentMethod("Payconiq - Sticker 1"),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // ERROR => Retry C
            PaymentScreen.clickPaymentline("Payconiq - Sticker 1", undefined, 3),
            PaymentScreen.clickRetryButton(),
            Payconiq.closeStickerAlreadyInUseErrorDialog(),
            PaymentScreen.hasActionState("retry"),

            // Order 1001 - Sticker 2 [E]
            PaymentScreen.clickPaymentMethod("Payconiq - Sticker 2"),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // Order 1002 - Display [F]
            Chrome.createFloatingOrder(),
            initOrder(),
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // ERROR + Not created =>  Order 1002 - Sticker 2 [G]
            PaymentScreen.clickPaymentMethod("Payconiq - Sticker 2"),
            Payconiq.closeStickerAlreadyInUseErrorDialog(),
            PaymentScreen.countPaymentlinesIs(1),

            // Cancel E and retry creating G
            Chrome.clickFloatingOrder("1001"),
            PaymentScreen.clickPaymentline("Payconiq - Sticker 2", undefined, 5),
            PaymentScreen.clickCancelButton(),
            PaymentScreen.hasActionState("retry"),
            Chrome.clickFloatingOrder("1002"),
            PaymentScreen.clickPaymentMethod("Payconiq - Sticker 2"),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // ERROR => Retry E
            Chrome.clickFloatingOrder("1001"),
            PaymentScreen.clickPaymentline("Payconiq - Sticker 2", undefined, 5),
            PaymentScreen.clickRetryButton(),
            Payconiq.closeStickerAlreadyInUseErrorDialog(),
            PaymentScreen.hasActionState("retry"),
        ].flat(),
});

registry.category("web_tour.tours").add("payconiq_show_qr_code", {
    steps: () =>
        [
            Chrome.startPoS(),
            Dialog.confirm("Open Register"),
            initOrder(),

            // Display waiting
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.qrPopupIsShown("10.00"),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.openQrPopupFromPaymentline({ selected: true }),
            PaymentScreen.qrPopupIsShown("10.00"),
            PaymentScreen.closeQrPopup(),

            // Display cancel
            PaymentScreen.clickCancelButton(),
            PaymentScreen.openQrPopupFromPaymentlineIsDisabled(),

            // Display retry
            PaymentScreen.enterPaymentLineAmount("Payconiq - Display", "2.00"),
            PaymentScreen.clickRetryButton(),
            PaymentScreen.qrPopupIsShown("2.00"),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.openQrPopupFromPaymentline({ selected: true }),
            PaymentScreen.qrPopupIsShown("2.00"),
            PaymentScreen.closeQrPopup(),

            // Sticker waiting
            PaymentScreen.clickPaymentMethod("Payconiq - Sticker 1"),
            PaymentScreen.qrPopupIsNotShown(),
            PaymentScreen.openQrPopupFromPaymentline({ selected: true }),
            PaymentScreen.qrPopupIsShown("10.00"),
            PaymentScreen.closeQrPopup(),

            // Sticker cancel
            PaymentScreen.clickCancelButton(),
            PaymentScreen.openQrPopupFromPaymentlineIsDisabled(),

            // Sticker retry
            PaymentScreen.enterPaymentLineAmount("Payconiq - Sticker 1", "3.00"),
            PaymentScreen.clickRetryButton(),
            PaymentScreen.qrPopupIsNotShown(),
            PaymentScreen.openQrPopupFromPaymentline({ selected: true }),
            PaymentScreen.qrPopupIsShown("3.00"),
            PaymentScreen.closeQrPopup(),

            // Open display sticker without selecting it and pay for the sticker
            PaymentScreen.openQrPopupFromPaymentline({ name: "Payconiq - Display" }),
            PaymentScreen.qrPopupIsShown("2.00"),
            Payconiq.mockCallbackPayconic("SUCCEEDED"),
            PaymentScreen.qrPopupIsShown("2.00"),

            // Pay now for the display
            Payconiq.mockCallbackPayconic("SUCCEEDED", 2),
            PaymentScreen.qrPopupIsNotShown(),

            // Payment failed close qr
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.qrPopupIsShown("5.00"),
            Payconiq.mockCallbackPayconic("FAILED"),
            PaymentScreen.qrPopupIsNotShown(),
        ].flat(),
});

registry.category("web_tour.tours").add("payconiq_success_payment", {
    steps: () =>
        [
            Chrome.startPoS(),
            Dialog.confirm("Open Register"),
            initOrder(),

            // Order 1001 - Display 5€ [A]
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.clickCancelButton(),
            PaymentScreen.enterPaymentLineAmount("Payconiq - Display", "5.00"),
            PaymentScreen.hasActionState("retry"),
            PaymentScreen.clickRetryButton(),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // Order 1001 - Display 2€ [B]
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.clickCancelButton(),
            PaymentScreen.enterPaymentLineAmount("Payconiq - Display", "2.00"),
            PaymentScreen.hasActionState("retry"),
            PaymentScreen.clickRetryButton(),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // Pay payment line A while being on another payment line - notified
            Payconiq.mockCallbackPayconic("SUCCEEDED", 2),
            Payconiq.notifiedPaymentReceived(),
            PaymentScreen.clickPaymentline("Payconiq - Display", "5.00"),
            PaymentScreen.hasActionState("done"),
            PaymentScreen.clickPaymentline("Payconiq - Display", "2.00"),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // Pay payment line B
            Payconiq.mockCallbackPayconic("SUCCEEDED", 1),
            PaymentScreen.hasActionState("done"),

            // Order 1001 - Display 3€ (fully paid) [C]
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // Pay payment line C - Autovalidate order
            Payconiq.mockCallbackPayconic("SUCCEEDED"),
            FeedbackScreen.isShown(),
            FeedbackScreen.clickNextOrder(),

            // Order 1002 - Display 5€ [D]
            initOrder(),
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.clickCancelButton(),
            PaymentScreen.enterPaymentLineAmount("Payconiq - Display", "5.00"),
            PaymentScreen.hasActionState("retry"),
            PaymentScreen.clickRetryButton(),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // Pay payment line D while on another order - notified
            Chrome.createFloatingOrder(),
            Payconiq.mockCallbackPayconic("SUCCEEDED"),
            Payconiq.notifiedOrderPartiallyPaid("1002"),

            // Order 1002 - Display 5€ (fully paid) [E]
            Chrome.clickFloatingOrder("1002"),
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // Pay payment line E while on another order - notified + NOT autovalidate
            Chrome.clickFloatingOrder("1003"),
            Payconiq.mockCallbackPayconic("SUCCEEDED"),
            Payconiq.notifiedOrderFullyPaid("1002"),
            Chrome.clickFloatingOrder("1002"),
            PaymentScreen.clickValidate(),
            FeedbackScreen.isShown(),

            // Order 1003 - Force done payment [F] - autovalidate
            FeedbackScreen.clickNextOrder(),
            initOrder(),
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.hasActionState("waiting_customer_action"),
            PaymentScreen.clickForceDoneButton(),
            FeedbackScreen.isShown(),

            // Order 1004 - Receive a IDENTIFIED callback [G] - autovalidate
            FeedbackScreen.clickNextOrder(),
            initOrder(),
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.hasActionState("waiting_customer_action"),
            Payconiq.mockCallbackPayconic("IDENTIFIED"),
            PaymentScreen.hasActionState("waiting_customer_action"),
            Payconiq.mockCallbackPayconic("SUCCEEDED"),
            FeedbackScreen.isShown(),
        ].flat(),
});

registry.category("web_tour.tours").add("payconiq_failed_payment", {
    steps: () =>
        [
            Chrome.startPoS(),
            Dialog.confirm("Open Register"),
            initOrder(),

            // Add a new payment line using Payconiq
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // Simulate a AUTHORIZATION_FAILED payment from Payconiq side
            Payconiq.mockCallbackPayconic("AUTHORIZATION_FAILED"),
            PaymentScreen.hasActionState("retry"),
            Payconiq.notifiedPayconiqPaymentError("Payment failed"),

            // Simulate a FAILED payment from Payconiq side
            PaymentScreen.clickRetryButton(),
            PaymentScreen.hasActionState("waiting_customer_action"),
            Payconiq.mockCallbackPayconic("FAILED"),
            PaymentScreen.hasActionState("retry"),
            Payconiq.notifiedPayconiqPaymentError("Payment failed"),

            // Simulate a EXPIRED payment from Payconiq side
            PaymentScreen.clickRetryButton(),
            PaymentScreen.hasActionState("waiting_customer_action"),
            Payconiq.mockCallbackPayconic("EXPIRED"),
            PaymentScreen.hasActionState("retry"),
            Payconiq.notifiedPayconiqPaymentError("Payment expired"),

            // Simulate a CANCELLED payment from Payconiq side
            PaymentScreen.clickRetryButton(),
            PaymentScreen.hasActionState("waiting_customer_action"),
            Payconiq.mockCallbackPayconic("CANCELLED"),
            PaymentScreen.hasActionState("retry"),
            Payconiq.notifiedPayconiqPaymentError("Payment cancelled"),

            // Failed while not current order
            Chrome.createFloatingOrder(),
            Payconiq.mockCallbackPayconic("FAILED"),
            Payconiq.notifiedPayconiqPaymentError("A payment for order 1001 has failed."),
        ].flat(),
});

registry.category("web_tour.tours").add("payconiq_failed_to_cancel_payment_error_422", {
    steps: () =>
        [
            Chrome.startPoS(),
            Dialog.confirm("Open Register"),
            initOrder(),

            // Add a new payment line using Payconiq
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // Cancel the payment with an error 422 thrown --> ask to force cancel the payment
            PaymentScreen.clickCancelButton(),
            Payconiq.payconiqAskForceCancelDialogIsShown(),
            Dialog.confirm("Close"),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // Force cancel the payment
            PaymentScreen.clickCancelButton(),
            Payconiq.payconiqAskForceCancelDialogIsShown(),
            Dialog.confirm("Force Cancel", ".btn-secondary"),
            PaymentScreen.hasActionState("retry"),

            // Can retry to send the payment
            PaymentScreen.clickRetryButton(),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.hasActionState("waiting_customer_action"),
        ].flat(),
});

registry.category("web_tour.tours").add("payconiq_failed_to_cancel_payment_error_429", {
    steps: () =>
        [
            Chrome.startPoS(),
            Dialog.confirm("Open Register"),
            initOrder(),

            // Add a new payment line using Payconiq
            PaymentScreen.clickPaymentMethod("Payconiq - Display"),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.hasActionState("waiting_customer_action"),

            // Cancel the payment with an error 429 thrown --> caught and ignore the error
            PaymentScreen.clickCancelButton(),
            PaymentScreen.hasActionState("retry"),

            // Can retry to send the payment
            PaymentScreen.clickRetryButton(),
            PaymentScreen.closeQrPopup(),
            PaymentScreen.hasActionState("waiting_customer_action"),
        ].flat(),
});
