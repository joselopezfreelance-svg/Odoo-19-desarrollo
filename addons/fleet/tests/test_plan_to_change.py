# Part of Odoo. See LICENSE file for full copyright and licensing details.
from odoo.tests import tagged
from .test_access_rights import TestFleet  # Import the base class


@tagged('post_install', '-at_install')
class TestFleetVehicleDriverCancellation(TestFleet):

    def test_01_cancel_plan_to_change_car(self):
        """
        Tests the core scenario:
        Bob is driver of car A, he receives his link and sign with another car B.
            Car A : Driver Bob + Plan to change = true
            Car B : Future Driver : Bob
        Bob changes his mind and finally takes back his car A
            Car A : Driver Bob + Plan to change = true + Future Driver = Bob
            Car B : Future Driver : Bob
        """
        bob = self.user.partner_id

        car_a = self.env["fleet.vehicle"].create({
            "model_id": self.car_model.id,
            "driver_id": bob.id,
            "plan_to_change_car": True,
        })
        car_b = self.env["fleet.vehicle"].create({
            "model_id": self.car_model.id,
            "future_driver_id": bob.id,
        })

        car_a.write({"future_driver_id": bob.id})

        self.assertFalse(car_a.plan_to_change_car, "CarA plan to change should be False.")
        self.assertFalse(car_a.future_driver_id, "CarA Future Driver should be cleared.")
        self.assertFalse(car_b.future_driver_id, "Car B Future Driver should be cleared.")

    def test_02_cancel_plan_to_change_bike(self):
        """
        Tests the core scenario:
        Bob is driver of car A, he receives his link and sign with another Bike B.
            Bike A : Driver Bob + Plan to change = true
            Bike B : Future Driver : Bob
        Bob changes his mind and finally takes back his Bike A
            Bike A : Driver Bob + Plan to change = true + Future Driver = Bob
            Bike B : Future Driver : Bob
        """
        bob = self.user.partner_id

        bike_a = self.env["fleet.vehicle"].create({
            "model_id": self.bike_model.id,
            "driver_id": bob.id,
            "plan_to_change_bike": True,
        })
        bike_b = self.env["fleet.vehicle"].create({
            "model_id": self.bike_model.id,
            "future_driver_id": bob.id,
        })

        bike_a.write({"future_driver_id": bob.id})

        self.assertFalse(bike_a.plan_to_change_bike, "BikeA plan to change should be False.")
        self.assertFalse(bike_a.future_driver_id, "BikeA Future Driver should be cleared.")
        self.assertFalse(bike_b.future_driver_id, "BikeB Future Driver should be cleared.")

    def test_03_cancel_plan_to_change_multi_users(self):
        """
        Driver == Future Driver on Car B
        """
        bob = self.user.partner_id
        alice = self.user.partner_id

        car_a = self.env["fleet.vehicle"].create({
            "model_id": self.car_model.id,
            "driver_id": alice.id,
            "future_driver_id": bob.id,
            "plan_to_change_car": True,
        })

        car_b = self.env["fleet.vehicle"].create({
            "model_id": self.car_model.id,
            "driver_id": bob.id,
            "plan_to_change_car": True,
        })

        car_b.write({"future_driver_id": bob.id})

        self.assertFalse(car_b.future_driver_id, "CarB Future Driver should be cleared.")
        self.assertFalse(car_b.plan_to_change_car, "CarB Plan to change should be False.")
        self.assertFalse(car_a.future_driver_id, "CarA Future Driver should be cleared.")

        self.assertEqual(car_a.driver_id.id, alice.id, "CarA driver remains Alice.")
        self.assertTrue(car_a.plan_to_change_car, "CarA Plan to change remains True.")
