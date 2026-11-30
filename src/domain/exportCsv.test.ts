import { describe, expect, it } from 'vitest';
import { exportTransactionsCsv } from './exportCsv';
import { createDefaultCategories } from './defaultCategories';
import type { Transaction } from '../types/ledger';

const make = (id:string,date:string,note:string,deletedAt:string|null=null):Transaction=>({id,type:'expense',amountCents:1234,categoryId:'expense-food',date,note,createdAt:`${date}T00:00:00Z`,updatedAt:`${date}T00:00:00Z`,deletedAt,deviceId:'d'});
describe('CSV export',()=>{
  it('带 BOM、倒序、RFC4180 转义并防公式注入',()=>{
    const csv=exportTransactionsCsv([make('old','2026-01-01','普通'),make('new','2026-02-01','=SUM(1,2)'),make('gone','2026-03-01','gone','x')],createDefaultCategories());
    expect(csv.startsWith('\uFEFF日期,类型')).toBe(true); expect(csv.indexOf('new')).toBeLessThan(csv.indexOf('old'));
    expect(csv).toContain('"\'=SUM(1,2)"'); expect(csv).not.toContain('gone'); expect(csv).toContain('12.34');
  });
  it('分类与备注均防公式注入，大额可直接求和', () => {
    const row = { ...make('id', '2026-01-01', '+42'), amountCents: 123456 };
    const category = { ...createDefaultCategories()[0], name: '=1+1' };
    expect(exportTransactionsCsv([row], [category]).split('\r\n')[1])
      .toBe("2026-01-01,支出,'=1+1,1234.56,'+42,id");
  });
});
