import { DataServiceOptions } from "@point_of_sale/app/models/data_service_options";
import { patch } from "@web/core/utils/patch";

patch(DataServiceOptions.prototype, {
    get databaseTable() {
        return {
            ...super.databaseTable,
            "loyalty.card": {
                key: "id",
                condition: (record) =>
                    record["<-pos.order.line.coupon_id"].find(
                        (l) => !(l.order_id?.finalized && typeof l.order_id.id === "number")
<<<<<<< 4490242c2999f9324038b3acbe5a235e75e1854c:addons/pos_loyalty/static/src/app/models/data_service_options.js
                    ),
||||||| a03fb90069c5a51340c81626cc90dbea22ca45bb:addons/pos_loyalty/static/src/overrides/models/data_service_options.js
                    );
                },
=======
                    );
                },
                getRecordsBasedOnLines: (orderlines) => {
                    return orderlines.map((line) => line.coupon_id).filter((c) => c);
                },
>>>>>>> 039f19b8aafa389509296a763947b579e4c07bc5:addons/pos_loyalty/static/src/overrides/models/data_service_options.js
            },
        };
    },
    get pohibitedAutoLoadedModels() {
        return [
            ...super.pohibitedAutoLoadedModels,
            "loyalty.program",
            "loyalty.rule",
            "loyalty.reward",
        ];
    },
    get cleanupModels() {
        return [...super.cleanupModels, "loyalty.program"];
    },
});
