import { models } from "@web/../tests/web_test_helpers";

export class ProductTemplateAttributeLine extends models.ServerModel {
    _name = "product.template.attribute.line";

    _records = [
        {
            id: 1,
            attribute_id: 7,
            product_template_value_ids: [1, 2],
        },
    ];

    _load_pos_data_fields() {
        return ["display_name", "attribute_id", "product_template_value_ids"];
    }
}
