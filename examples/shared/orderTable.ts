import type {
  CreateTableOptions,
  SchemxTableCellContext,
  TableDictionaryOption,
} from "@schemx/core"

/**
 * 订单状态接口返回的业务码。
 */
type OrderStatus = "pending" | "shipped" | "completed" | "cancelled"

/**
 * 一条演示订单及其商品摘要。
 */
export interface OrderRow {
  /**
   * 跨排序和分页保持稳定的订单编号。
   */
  orderNo: string
  /**
   * 下单人信息，用于演示嵌套字段路径。
   */
  customer: { name: string }
  /**
   * 本订单的商品名称。
   */
  product: { name: string }
  /**
   * 购买数量。
   */
  quantity: number
  /**
   * 商品单价，单位为元。
   */
  unitPrice: number
  /**
   * 用于字典映射的状态码。
   */
  status: OrderStatus
  /**
   * 一笔订单可以同时具有多个标签。
   */
  tags: ("priority" | "gift")[]
  /**
   * 发货日期。尚未发货时为 null。
   */
  shippedAt: string | null
}

// 请求完成前，使用同一组业务码的简短状态文案。
const initialStatusOptions = [
  { value: "pending", label: "待处理" },
  { value: "shipped", label: "运输中" },
  { value: "completed", label: "完成" },
  { value: "cancelled", label: "取消" },
] satisfies readonly TableDictionaryOption[]

// 标签列的静态字典，用于映射数组中的每一项。
const tagOptions = [
  { value: "priority", label: "加急" },
  { value: "gift", label: "礼品" },
] satisfies readonly TableDictionaryOption[]

/**
 * 模拟加载订单状态字典。
 */
async function fetchOrderStatuses(): Promise<readonly TableDictionaryOption[]> {
  return [
    { value: "pending", label: "待发货" },
    { value: "shipped", label: "已发货" },
    { value: "completed", label: "已完成" },
    { value: "cancelled", label: "已取消" },
  ]
}

// 金额以人民币格式展示，原始值继续用于数值排序。
const currency = new Intl.NumberFormat("zh-CN", { style: "currency", currency: "CNY" })

/**
 * 格式化金额列的数字值。
 * @param cell - 已取值的单元格。
 */
function formatAmount(cell: SchemxTableCellContext<OrderRow>): string | undefined {
  return typeof cell.value === "number" ? currency.format(cell.value) : undefined
}

/**
 * 可直接传给 createSchemx().createTable() 的订单演示数据与列定义。
 */
export const orderTableDemo: CreateTableOptions<OrderRow> = {
  rowId: "orderNo",
  rows: [
    {
      orderNo: "SO-1001",
      customer: { name: "林晓" },
      product: { name: "机械键盘" },
      quantity: 2,
      unitPrice: 599,
      status: "completed",
      tags: ["priority", "gift"],
      shippedAt: "2026-11-26",
    },
    {
      orderNo: "SO-1002",
      customer: { name: "周宁" },
      product: { name: "无线鼠标" },
      quantity: 1,
      unitPrice: 269.5,
      status: "shipped",
      tags: ["priority"],
      shippedAt: "2026-11-28",
    },
    {
      orderNo: "SO-1003",
      customer: { name: "许悦" },
      product: { name: "桌面支架" },
      quantity: 3,
      unitPrice: 89,
      status: "pending",
      tags: [],
      shippedAt: null,
    },
    {
      orderNo: "SO-1004",
      customer: { name: "陈瑜" },
      product: { name: "键帽试用装" },
      quantity: 1,
      unitPrice: 0,
      status: "cancelled",
      tags: ["gift"],
      shippedAt: null,
    },
  ],
  schemas: [
    {
      key: "sequence",
      label: "序号",
      // rowIndex 是调用方提供的当前展示位置，从 0 开始。
      formatCell: ({ rowIndex }) =>
        rowIndex === undefined ? undefined : String(rowIndex + 1),
    },
    { name: "orderNo", label: "订单编号" },
    { name: "customer.name", label: "客户" },
    {
      key: "productInfo",
      label: "商品明细",
      children: [
        { name: "product.name", label: "商品" },
        { name: "quantity", label: "数量" },
        {
          key: "pricing",
          label: "价格",
          children: [
            { name: "unitPrice", label: "单价", formatCell: formatAmount },
            {
              key: "amount",
              label: "小计",
              formatCell: ({ row }) => currency.format(row.quantity * row.unitPrice),
            },
          ],
        },
      ],
    },
    {
      key: "fulfillment",
      label: "履约信息",
      children: [
        {
          name: "status",
          label: "状态",
          dict: { api: fetchOrderStatuses },
          formatCell: ({ row, text }) =>
            text === row.status
              ? initialStatusOptions.find(({ value }) => value === row.status)?.label
              : text,
        },
        { name: "shippedAt", label: "发货日期", emptyValueText: "未发货" },
      ],
    },
    {
      name: "tags",
      label: "标签",
      formatCell: ({ row }) =>
        row.tags
          .map((tag) => tagOptions.find(({ value }) => value === tag)?.label ?? tag)
          .join(","),
    },
  ],
}
