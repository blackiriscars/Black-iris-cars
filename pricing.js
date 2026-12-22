const defaultDiscounts = [{days: 11, percent: 5}, {days: 26, percent: 10}];

// All vehicles share one schedule, including newly added cars without saved settings.
function fleetSchedule(cars) {
    return cars.find(car => car.fleetDiscounts)?.fleetDiscounts ?? defaultDiscounts;
}

function rentalDiscount(days, tiers) {
    let percent = 0;
    for (const tier of tiers) {
        if (days >= tier.days && tier.percent > 0 && tier.percent < 100) {
            percent = tier.percent;
        }
    }
    return percent;
}
