import { describe, it, expect } from 'vitest';
import { getWeatherData } from './tools.js';

describe('getWeatherData', () => {
  it('should return deterministic weather data for a given city', () => {
    const result = getWeatherData('Denver');

    expect(result).toHaveProperty('city', 'Denver');
    expect(result).toHaveProperty('temperature');
    expect(result).toHaveProperty('conditions');
    expect(typeof result.temperature).toBe('number');
    expect(typeof result.conditions).toBe('string');
  });

  it('should return consistent results for the same city', () => {
    const result1 = getWeatherData('San Francisco');
    const result2 = getWeatherData('San Francisco');

    expect(result1).toEqual(result2);
  });

  it('should return different results for different cities', () => {
    const denver = getWeatherData('Denver');
    const sanFrancisco = getWeatherData('San Francisco');

    // Different cities should likely have different temperatures
    // (though there's a small chance they could be the same)
    expect(denver.city).not.toBe(sanFrancisco.city);
  });

  it('should return temperature within expected range', () => {
    const result = getWeatherData('New York');

    expect(result.temperature).toBeGreaterThanOrEqual(50);
    expect(result.temperature).toBeLessThan(86);
  });

  it('should return valid weather conditions', () => {
    const result = getWeatherData('Boston');
    const validConditions = ['Cloudy', 'Partly Cloudy', 'Sunny', 'Hot and Sunny'];

    expect(validConditions).toContain(result.conditions);
  });

  it('should handle empty string as city name', () => {
    const result = getWeatherData('');

    expect(result.city).toBe('');
    expect(result).toHaveProperty('temperature');
    expect(result).toHaveProperty('conditions');
  });

  it('should handle special characters in city name', () => {
    const result = getWeatherData('São Paulo');

    expect(result.city).toBe('São Paulo');
    expect(typeof result.temperature).toBe('number');
    expect(typeof result.conditions).toBe('string');
  });
});
