import { _t } from "@web/core/l10n/translation";
import { useService } from "@web/core/utils/hooks";
import { BaseOptionComponent, useDomState } from "@html_builder/core/utils";

export class ProductVariantOption extends BaseOptionComponent {
    static template = "website_sale.ProductVariantOption";
    static selector = "#product_detail";
    static editableOnly = false;
    static title = _t("Variant");

    setup() {
        this.orm = useService("orm");
        this.domState = useDomState(async (el) => {
            const productProduct = el.querySelector('[data-oe-model="product.product"]');
            const productTemplate = el.querySelector('[data-oe-model="product.template"]');
            const variantId = productProduct ? parseInt(productProduct.dataset.oeId) : null;
            const templateId = productTemplate ? parseInt(productTemplate.dataset.oeId) : null;
            const variant = variantId ?
                    (await this.orm.searchRead(
                        "product.product",
                        [["id", "=", variantId]],
                        ["name", "additional_product_tag_ids"]
                    ))[0] : null;

            const template = templateId ?
                    (await this.orm.searchRead(
                        "product.template",
                        [["id", "=", templateId]],
                        ["name", "product_tag_ids"]
                    ))[0] : null;

            return {
                variantId,
                templateId,
                variant,
                template,
            }
        })
    }
}
