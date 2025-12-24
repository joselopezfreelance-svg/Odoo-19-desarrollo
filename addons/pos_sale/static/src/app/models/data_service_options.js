import { DataServiceOptions } from "@point_of_sale/app/models/data_service_options";
import { patch } from "@web/core/utils/patch";

patch(DataServiceOptions.prototype, {
    get databaseTable() {
        return {
            ...super.databaseTable,
            "sale.order": {
                key: "id",
                condition: (record) =>
                    record.models["pos.order.line"].find(
                        (l) => l.sale_order_origin_id?.id === record.id
<<<<<<< 4490242c2999f9324038b3acbe5a235e75e1854c:addons/pos_sale/static/src/app/models/data_service_options.js
                    ),
||||||| a03fb90069c5a51340c81626cc90dbea22ca45bb:addons/pos_sale/static/src/overrides/models/data_service_options.js
                    );
                },
=======
                    );
                },
                getRecordsBasedOnLines: (orderlines) => {
                    return orderlines.map((line) => line.sale_order_origin_id).filter((so) => so);
                },
>>>>>>> 039f19b8aafa389509296a763947b579e4c07bc5:addons/pos_sale/static/src/overrides/models/data_service_options.js
            },
            "sale.order.line": {
                key: "id",
                condition: (record) =>
                    record.models["pos.order.line"].find(
                        (l) => l.sale_order_line_id?.id === record.id
<<<<<<< 4490242c2999f9324038b3acbe5a235e75e1854c:addons/pos_sale/static/src/app/models/data_service_options.js
                    ),
||||||| a03fb90069c5a51340c81626cc90dbea22ca45bb:addons/pos_sale/static/src/overrides/models/data_service_options.js
                    );
                },
=======
                    );
                },
                getRecordsBasedOnLines: (orderlines) => {
                    return orderlines.map((line) => line.sale_order_line_id).filter((sol) => sol);
                },
>>>>>>> 039f19b8aafa389509296a763947b579e4c07bc5:addons/pos_sale/static/src/overrides/models/data_service_options.js
            },
        };
    },
});
