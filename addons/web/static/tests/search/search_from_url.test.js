import { expect, test } from "@odoo/hoot";
import {
    contains,
    defineModels,
    fields,
    models,
    mountView,
    mountWithSearch,
    onRpc,
    webModels,
} from "@web/../tests/web_test_helpers";
import { SearchBar } from "@web/search/search_bar/search_bar";
import { Domain } from "@web/core/domain";
import { redirect } from "@web/core/utils/urls";

class MockPurchaseOrders extends models.Model {
    _name = "mock.purchase.order";
    state = fields.Selection({
        selection: [
            ["draft", "Draft"],
            ["sent", "Sent"],
        ],
    });
    partner_id = fields.Many2one({ relation: "res.partner" });
    user_id = fields.Many2one({ relation: "res.users" });
    date_order = fields.Date();
    _records = [
        { id: 1, state: "draft" },
        { id: 2, state: "sent" },
        { id: 3, state: "sent" },
    ];
}

const { ResCompany, ResPartner, ResUsers } = webModels;
defineModels({ MockPurchaseOrders, ResCompany, ResPartner, ResUsers });

test("URL with single filter creates filter with domain", async () => {
    redirect("?domain=%5B(%22state%22%2C%20%22%3D%22%2C%20%22sent%22)%5D");
    const searchBar = await mountWithSearch(SearchBar, { resModel: "mock.purchase.order" });

    expect(`.o_searchview .o_searchview_facet`).toHaveCount(1);
    expect(searchBar.env.searchModel.domain).toEqual([["state", "=", "sent"]]);
    const shared = searchBar.env.searchModel.getSearchItems(
        (it) => it.isActive && it.description === "Shared"
    )[0];
    expect(new Domain(shared.domain).toList()).toEqual([["state", "=", "sent"]]);

    // Removing the "Shared" filter should reset domain
    await contains(".o_facet_remove").click();
    expect(searchBar.env.searchModel.domain).toEqual([]);
});

test.tags("desktop"); // List view arch hides search Bar on mobile (but not mountWith)
test("URL with single filter triggers RPC and filters record list", async () => {
    redirect("?domain=%5B(%22state%22%2C%20%22%3D%22%2C%20%22sent%22)%5D");
    // In this test we focus on the RPC which is triggered by mounting a view list
    let expectedDomain = [["state", "=", "sent"]];
    onRpc(async (params) => {
        if (params.method == "web_search_read") {
            expect(params.kwargs.domain).toEqual(expectedDomain);
        }
    });
    await mountView({
        type: "list",
        resModel: "mock.purchase.order",
        arch: `<list> <field name="state"/> </list>`,
    });

    expect(`.o_searchview .o_searchview_facet`).toHaveCount(1);
    expect(`.o_list_table .o_data_cell`).toHaveCount(2);

    // Removing the "Shared" filter should reset domain
    expectedDomain = [];
    await contains(".o_facet_remove").click();
    expect(`.o_list_table .o_data_cell`).toHaveCount(3);
});

test("URL with multiple filters (incl. custom) creates shared filter", async () => {
    redirect(
        "?domain=%5B%22%26%22%2C%20(%22state%22%2C%20%22%3D%22%2C%20%22sent%22)%2C%20(%22partner_id%22%2C%20%22ilike%22%2C%20%22John Doe%22)%5D"
    );
    const searchBar = await mountWithSearch(SearchBar, { resModel: "mock.purchase.order" });
    expect(`.o_searchview .o_searchview_facet`).toHaveCount(1); // Only show 1 "shared filter"
    expect(searchBar.env.searchModel.domain).toEqual([
        "&",
        ["state", "=", "sent"],
        ["partner_id", "ilike", "John Doe"],
    ]);
    // Also check that the search item has the correct domain (so user can edit it by clicking on it)
    const shared = searchBar.env.searchModel.getSearchItems(
        (it) => it.isActive && it.description === "Shared"
    )[0];
    expect(new Domain(shared.domain).toList()).toEqual([
        "&",
        ["state", "=", "sent"],
        ["partner_id", "ilike", "John Doe"],
    ]);
});

test("URL with single existing groupBy activates it", async () => {
    redirect("?groupBy=%5B%22partner_id%22%5D");
    const searchBar = await mountWithSearch(SearchBar, {
        resModel: "mock.purchase.order",
        searchMenuTypes: ["groupBy"],
        searchViewId: false,
    });
    expect(`.o_searchview .o_searchview_facet`).toHaveCount(1);
    expect(searchBar.env.searchModel.groupBy).toEqual(["partner_id"]);
});

test("URL with multiple groupBy (incl. custom), creates and activates single groupBy", async () => {
    redirect("?groupBy=%5B%22state%22%2C%22partner_id%22%5D");
    const searchBar = await mountWithSearch(SearchBar, {
        resModel: "mock.purchase.order",
        searchMenuTypes: ["groupBy"],
        searchViewId: false,
    });
    expect(`.o_searchview .o_searchview_facet`).toHaveCount(1);
    expect(searchBar.env.searchModel.groupBy).toEqual(["state", "partner_id"]);
    const activeState = searchBar.env.searchModel.getSearchItems(
        (it) => it.isActive && it.description === "State" // New filter for custom groupBy
    );
    expect(activeState).toHaveLength(1);
});

test("URL groupBy with sub-items activated", async () => {
    redirect("?groupBy=%5B%22date_order%3Ayear%22%5D");
    const searchBar = await mountWithSearch(SearchBar, {
        resModel: "mock.purchase.order",
        searchMenuTypes: ["groupBy"],
        searchViewId: false,
    });
    expect(searchBar.env.searchModel.groupBy).toEqual(["date_order:year"]);
});

test("URL with groupBy and orderBy activates ordered groupBy", async () => {
    redirect(
        "?groupBy=%5B%22partner_id%22%5D&orderBy=%5B%7B%22name%22%3A%22__count%22%2C%22asc%22%3Afalse%7D%5D"
    );
    const searchBar = await mountWithSearch(SearchBar, {
        resModel: "mock.purchase.order",
        searchMenuTypes: ["groupBy"],
        searchViewId: false,
    });
    expect(`.o_searchview .o_searchview_facet`).toHaveCount(1);
    expect(`.fa-sort-numeric-desc`).toHaveCount(1); // OrderBy desc icon
    expect(searchBar.env.searchModel.groupBy).toEqual(["partner_id"]);
    expect(searchBar.env.searchModel.orderBy).toEqual([{ asc: false, name: "__count" }]);
});

test("URL with filter + groupBy + orderBy activates filters", async () => {
    const url =
        "?domain=%5B(%22state%22%2C%20%22%3D%22%2C%20%22sent%22)%5D&groupBy=%5B%22partner_id%22%5D&orderBy=%5B%7B%22name%22%3A%22__count%22%2C%22asc%22%3Atrue%7D%5D";
    redirect(url);

    const searchBar = await mountWithSearch(SearchBar, {
        resModel: "mock.purchase.order",
        searchMenuTypes: ["groupBy"],
        searchViewId: false,
    });
    expect(`.o_searchview .o_searchview_facet`).toHaveCount(2); // One for the shared filter and one for the groupby
    expect(searchBar.env.searchModel.domain).toEqual([["state", "=", "sent"]]);
    expect(searchBar.env.searchModel.groupBy).toEqual(["partner_id"]);
    expect(`.fa-sort-numeric-asc`).toHaveCount(1); // OrderBy ascending icon
    expect(searchBar.env.searchModel.orderBy).toEqual([{ asc: true, name: "__count" }]);

    // Regenerating the url should give the same result as before, without the "?"
    expect(searchBar.env.searchModel._generateQueryString("")).toEqual(url.slice(1));
});
