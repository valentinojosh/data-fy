import {GAUGE_REFERENCE_MINUTES, estimatedDailyDuration, estimatedHours, listeningGauge} from './listeningAwareness';

test.each([
    [0, 0, 'rgb(31, 140, 75)'],
    [2500, 10, 'rgb(43, 146, 76)'],
    [5000, 20, 'rgb(55, 151, 77)'],
    [12500, 50, 'rgb(190, 146, 15)'],
    [17500, 70, 'rgb(223, 116, 40)'],
    [20000, 80, 'rgb(211, 68, 49)'],
    [21247.2, 84.9888, 'rgb(195, 57, 51)'],
    [25000, 100, 'rgb(156, 35, 46)'],
    [50000, 100, 'rgb(156, 35, 46)']
])('uses the fixed reference and corresponding color for %p minutes', (minutes, percent, color) => {
    expect(GAUGE_REFERENCE_MINUTES).toBe(25000);
    expect(listeningGauge(minutes).percent).toBeCloseTo(percent);
    expect(listeningGauge(minutes).color).toBe(color);
});

test.each([undefined, null, Infinity, NaN, -1, '21000'])('omits the gauge for %p', minutes => {
    expect(listeningGauge(minutes)).toBeNull();
});

test('only the fill clamps and equivalent hours still use the actual value', () => {
    expect(listeningGauge(50000).percent).toBe(100);
    expect(estimatedHours(50000)).toBeCloseTo(833.3333);
});

test.each([
    [0, '0 minutes'],
    [1, '0 minutes'],
    [365, '1 minute'],
    [2500, '7 minutes'],
    [5000, '14 minutes'],
    [21247.2, '58 minutes'],
    [21717.49, '59 minutes'],
    [21717.5, '1 hour'],
    [21900, '1 hour'],
    [22265, '1 hour 1 minute'],
    [25000, '1 hour 8 minutes'],
    [43800, '2 hours'],
    [44165, '2 hours 1 minute'],
    [50000, '2 hours 17 minutes'],
    [100000, '4 hours 34 minutes']
])('formats the daily average for %p annual minutes', (annualMinutes, expected) => {
    expect(estimatedDailyDuration(annualMinutes)).toBe(expected);
});

test.each([undefined, null, NaN, Infinity, -Infinity, -1, '365', false, []])(
    'omits the daily average for %p',
    annualMinutes => expect(estimatedDailyDuration(annualMinutes)).toBeNull()
);
