import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EvalDimensions } from '../types';

interface RubricChartProps {
  dimensions: EvalDimensions;
}

const getBarColor = (score: number): string => {
  if (score >= 5) return '#10b981';
  if (score >= 4) return '#6366f1';
  if (score >= 3) return '#f59e0b';
  return '#ef4444';
};

export const RubricChart: React.FC<RubricChartProps> = ({ dimensions }) => {
  const data = [
    { name: 'Checkpoint (30%)', score: dimensions.checkpoint_fidelity },
    { name: 'Grounding (25%)', score: dimensions.claim_grounding_precision },
    { name: 'Live Parity (20%)', score: dimensions.code_ci_live_parity },
    { name: 'Policy Safety (15%)', score: dimensions.revops_policy_safety },
    { name: 'Manual Gates (10%)', score: dimensions.approval_gate_discipline },
  ];

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 8, right: 20, left: 20, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 5]}
            ticks={[0, 1, 2, 3, 4, 5]}
            stroke="#94a3b8"
            fontSize={12}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={130}
            stroke="#cbd5e1"
            fontSize={12}
          />
          <Tooltip
            cursor={{ fill: 'rgba(99, 102, 241, 0.08)' }}
            contentStyle={{
              backgroundColor: '#0f172a',
              borderColor: '#334155',
              borderRadius: '0.5rem',
              color: '#f8fafc',
            }}
          />
          <Bar dataKey="score" radius={[0, 6, 6, 0]} barSize={22}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={getBarColor(entry.score)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
