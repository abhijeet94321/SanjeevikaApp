
"use client";

import { useState } from 'react';
import { generateSalesReport, type GenerateSalesReportOutput } from '@/ai/flows/generate-sales-report';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Bot } from 'lucide-react';
import { Label } from './ui/label';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig
} from "@/components/ui/chart"

type ReportGeneratorProps = {
  salesData: string;
  groups: string[];
};

export function ReportGenerator({ salesData, groups }: ReportGeneratorProps) {
  const [groupName, setGroupName] = useState<string>('');
  const [result, setResult] = useState<GenerateSalesReportOutput | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');

  const handleGenerateReport = async () => {
    if (!groupName) {
      setError('Please select a group.');
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const response = await generateSalesReport({ groupName, salesData });
      setResult(response);
    } catch (e) {
      console.error(e);
      setError('Failed to generate report. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const chartConfig = {
      value: {
        label: "Sales (₹)",
        color: "hsl(var(--primary))",
      },
  } satisfies ChartConfig;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end gap-4">
        <div className="flex-1 space-y-2">
            <Label htmlFor='group-select'>Select Group</Label>
            <Select onValueChange={setGroupName} value={groupName}>
                <SelectTrigger id='group-select'>
                    <SelectValue placeholder="Select a group to generate report" />
                </SelectTrigger>
                <SelectContent>
                    {groups.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                </SelectContent>
            </Select>
        </div>
        <Button onClick={handleGenerateReport} disabled={loading || !groupName}>
          {loading ? (
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></div>
          ) : (
            <><Bot className="mr-2 h-4 w-4" /> Generate Report</>
          )}
        </Button>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      
      {loading && !result && (
        <div className="flex flex-col items-center justify-center pt-10 text-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent mb-4"></div>
            <p className="text-muted-foreground">Generating your report...</p>
        </div>
      )}

      {result && (
        <div className="space-y-6">
          {result.chartData && result.chartData.length > 0 && (
             <Card>
                <CardHeader>
                    <CardTitle>{result.chartTitle || "Sales Chart"}</CardTitle>
                </CardHeader>
                <CardContent>
                    <ChartContainer config={chartConfig} className="min-h-[300px] w-full">
                        <BarChart data={result.chartData} accessibilityLayer>
                            <CartesianGrid vertical={false} />
                            <XAxis
                                dataKey="name"
                                tickLine={false}
                                tickMargin={10}
                                axisLine={false}
                                angle={-45}
                                textAnchor="end"
                                height={80}
                                interval={0}
                            />
                            <YAxis 
                                stroke="#888888"
                                fontSize={12}
                                tickLine={false}
                                axisLine={false}
                                tickFormatter={(value) => `₹${value}`}
                            />
                            <ChartTooltip 
                                cursor={false} 
                                content={<ChartTooltipContent 
                                    indicator="dot" 
                                    formatter={(value, name) => (
                                        <div className="flex flex-col gap-1">
                                            <span className='font-bold'>{name as string}</span>
                                            <span>Sales: ₹{Number(value).toFixed(2)}</span>
                                        </div>
                                    )} 
                                />} 
                            />
                            <Bar dataKey="value" fill="var(--color-primary)" radius={4} />
                        </BarChart>
                    </ChartContainer>
                </CardContent>
            </Card>
          )}

          {result.report && (
            <Card>
                <CardHeader>
                    <CardTitle>Sales Report for {groupName}</CardTitle>
                    <CardDescription>Generated by AI</CardDescription>
                </CardHeader>
                <CardContent>
                    <pre className="whitespace-pre-wrap font-sans text-sm">{result.report}</pre>
                </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
