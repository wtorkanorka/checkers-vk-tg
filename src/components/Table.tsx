import { memo } from 'react';
import type { ReactNode } from 'react';

type TableColumn = {
  key: string;
  label: string;
  className?: string;
};

type TableProps<T> = {
  columns: TableColumn[];
  data: T[];
  highlightRow?: (row: T) => boolean;
  rowClassName?: (row: T) => string;
};

function TableComponent<T>({ columns, data, highlightRow, rowClassName }: TableProps<T>) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-gray-200">
            {columns.map((col) => (
              <th key={col.key} className="py-2 px-3 text-sm font-semibold text-gray-600 uppercase tracking-wider" style={{ textAlign: 'center' }}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => {
            const isHighlighted = highlightRow ? highlightRow(row) : false;
            return (
              <tr
                key={i}
                className={`border-b border-gray-100 ${rowClassName ? rowClassName(row) : ''} ${
                  isHighlighted ? 'bg-blue-50' : ''
                }`}
                style={{ textAlign: 'center' }}
              >
                {columns.map((col) => (
                  <td key={col.key} className="py-2 px-3 text-sm text-gray-800" style={{ textAlign: 'center' }}>
                    {(row as Record<string, ReactNode>)[col.key]}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const Table = memo(TableComponent) as typeof TableComponent;

export default Table;
