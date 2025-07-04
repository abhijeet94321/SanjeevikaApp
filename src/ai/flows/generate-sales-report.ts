
'use server';

/**
 * @fileOverview Generates an AI-powered sales report for admins.
 *
 * - generateSalesReport - A function that generates a sales report.
 * - GenerateSalesReportInput - The input type for the generateSalesReport function.
 * - GenerateSalesReportOutput - The return type for the generateSalesReport function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateSalesReportInputSchema = z.object({
  groupName: z.string().describe('The name of the group to generate a sales report for.'),
  salesData: z.string().describe('Sales data for the group to generate the report for'),
});
export type GenerateSalesReportInput = z.infer<typeof GenerateSalesReportInputSchema>;

const SalesChartDataItemSchema = z.object({
    name: z.string().describe("The name of the product or category."),
    value: z.number().describe("The corresponding sales value in rupees.")
});

const GenerateSalesReportOutputSchema = z.object({
  report: z.string().describe('A summary of key trends, insights, and recommendations based on the sales data.'),
  chartData: z.array(SalesChartDataItemSchema).describe("Data for a bar chart summarizing sales, like top 5-7 selling products by revenue. Must not be empty."),
  chartTitle: z.string().describe("A descriptive title for the chart, e.g., 'Top 5 Selling Products by Revenue'.")
});
export type GenerateSalesReportOutput = z.infer<typeof GenerateSalesReportOutputSchema>;

export async function generateSalesReport(input: GenerateSalesReportInput): Promise<GenerateSalesReportOutput> {
  return generateSalesReportFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateSalesReportPrompt',
  input: {schema: GenerateSalesReportInputSchema},
  output: {schema: GenerateSalesReportOutputSchema},
  prompt: `You are an AI assistant that generates sales reports for different groups within a company.

You will receive the group name and the sales data for that group. The sales data contains all products and transactions.

Your task is to:
1. Generate a human-readable sales report that includes key trends, insights, and recommendations.
2. Extract and structure data suitable for a bar chart to visually summarize a key aspect of the sales. For example, you could show the top 5-7 selling products by revenue.
3. Provide a clear title for the chart.

Focus on the data for the specified group: {{{groupName}}}
Full Sales Data: {{{salesData}}}

Generate the report, chart data, and chart title based on this information. The chartData array must not be empty.`,
});

const generateSalesReportFlow = ai.defineFlow(
  {
    name: 'generateSalesReportFlow',
    inputSchema: GenerateSalesReportInputSchema,
    outputSchema: GenerateSalesReportOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
