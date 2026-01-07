# Part of Odoo. See LICENSE file for full copyright and licensing details.

{
    'name': 'POS - Stock',
    'summary': 'Handle stock logic for POS.',
    'depends': ['point_of_sale', 'stock_account', 'product_expiry'],
    'auto_install': True,
    'data': [
        'security/pos_stock_security.xml',
        'security/ir.model.access.csv',
        'views/pos_order_view.xml',
        'views/product_view.xml',
        'views/pos_config_view.xml',
        'views/pos_session_view.xml',
        'views/res_config_settings_views.xml',
        'views/stock_reference_views.xml',
    ],
    'demo': [
        'data/pos_stock_data.xml',
    ],
    'assets': {
        'point_of_sale._assets_pos': [
            'pos_stock/static/src/**/*',
            ('remove', 'pos_stock/static/src/customer_display/*')
        ],
        'web.assets_frontend': [
            'pos_stock/static/src/customer_display/*',
        ],
        # 'web.assets_tests': [
        #     'pos_stock/static/tests/tours/*.js',
        # ],
        # 'web.assets_unit_tests': [
        #     'pos_stock/static/tests/*.test.js',
        # ],
    },
    'author': 'Odoo S.A.',
    'license': 'LGPL-3',
}
