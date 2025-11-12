import { z } from 'zod';
import { tool } from '@langchain/core/tools';

/**
 * Input schema for the getWeather tool using Zod
 */
const GetWeatherSchema = z.object({
  city: z.string().describe('The name of the city to get weather for'),
});

/**
 * Simulated weather tool that returns deterministic fake weather data.
 * In a real application, this would call an actual weather API.
 *
 * The temperature is deterministically computed based on the city name's hash,
 * making it predictable for testing purposes.
 *
 * @param city - City name to get weather for
 * @returns Simulated weather information
 */
export function getWeatherData(city: string): { city: string; temperature: number; conditions: string } {
  // Generate a deterministic "random" temperature based on city name
  // Simple hash function for reproducibility
  let hash = 0;
  for (let i = 0; i < city.length; i++) {
    hash = (hash << 5) - hash + city.charCodeAt(i);
    hash = hash & hash; // Convert to 32-bit integer
  }

  // Convert hash to temperature range (50-85°F)
  const temperature = 50 + (Math.abs(hash) % 36);

  // Deterministic conditions based on temperature
  let conditions: string;
  if (temperature < 60) {
    conditions = 'Cloudy';
  } else if (temperature < 70) {
    conditions = 'Partly Cloudy';
  } else if (temperature < 80) {
    conditions = 'Sunny';
  } else {
    conditions = 'Hot and Sunny';
  }

  return {
    city,
    temperature,
    conditions,
  };
}

/**
 * LangChain tool definition for weather lookup.
 * This tool can be used by LLMs that support function calling.
 */
export const getWeatherTool = tool(
  async ({ city }: z.infer<typeof GetWeatherSchema>) => {
    const weather = getWeatherData(city);
    return JSON.stringify(weather);
  },
  {
    name: 'get_weather',
    description: 'Get the current weather for a specified city. Returns temperature in Fahrenheit and general conditions.',
    schema: GetWeatherSchema,
  }
);

/**
 * Export all available tools as an array
 */
export const tools = [getWeatherTool];
