import { defineComponent, h, nextTick } from "vue"
import type { Component } from "vue"

import { createTableRendererRegistry, getLeafColumns } from "@schemx/core"
import { mount } from "@vue/test-utils"
import { expect, it } from "vite-plus/test"

import { createTableComponent } from ".."
import { createSchemx } from "../../../createSchemx"
import { createTableAdapter } from "../adapter"

it("工厂分别绑定多列组件、配置式表格和缺省原生布局", () => {
  // 组件式布局按用途使用两个列组件。
  const componentAdapter = createTableAdapter({
    components: {
      tableComponent: defineComponent({
        setup:
          (_props, { slots }) =>
          () =>
            h("section", slots.default?.()),
      }),
      columnComponents: {
        header: ({ label }: { label: string }) => h("header", label),
        cell: () => h("main", "内容"),
      },
    },
    renderTable: ({ view }, { tableComponent, columnComponents }) =>
      h(tableComponent, null, {
        default: () => [
          h(columnComponents.header, { label: view.columns[0]?.schema.label ?? "" }),
          h(columnComponents.cell),
        ],
      }),
  })

  // 配置式布局将列信息交给表格组件，不登记列组件。
  const arrayAdapter = createTableAdapter({
    components: {
      tableComponent: ({ columns }: { columns: string[] }) =>
        h("article", columns.join("、")),
    },
    renderTable: ({ view }, { tableComponent }) =>
      h(tableComponent, { columns: view.columns.map((column) => column.schema.label) }),
  })

  // 三个工厂用同一组列，验证不同布局相互隔离。
  const props = { schemas: [{ name: "amount", label: "金额" }], rows: [{ amount: 12 }] }

  const componentFactory = createSchemx({ table: { adapter: componentAdapter } })

  const arrayFactory = createSchemx({ table: { adapter: arrayAdapter } })

  const componentTable = mount(componentFactory.SchemxTable as Component, { props })

  const arrayTable = mount(arrayFactory.SchemxTable as Component, { props })

  const nativeTable = mount(createSchemx().SchemxTable as Component, { props })

  try {
    expect(componentTable.get("section header").text()).toBe("金额")
    expect(componentTable.get("section main").text()).toBe("内容")
    expect(arrayTable.get("article").text()).toBe("金额")
    expect(nativeTable.get("td").text()).toBe("12")
    expect(componentFactory.getSchemxTableConfig().adapter).toBe(componentAdapter)
    expect(componentFactory.getSchemxConfig().table.adapter).toBe(componentAdapter)
  } finally {
    componentTable.unmount()
    arrayTable.unmount()
    nativeTable.unmount()
  }
})

it("表单配置覆盖和重置不影响已有及后续表格的布局", async () => {
  const adapter = { renderTable: () => h("section", "自定义布局") }

  const registry = createTableRendererRegistry()

  const factory = createSchemx({
    table: { adapter, rendererRegistry: registry },
  })

  const Table = factory.SchemxTable as Component

  const props = { rows: [{ id: 1 }], schemas: [{ name: "id", label: "编号" }] }

  const original = mount(Table, { props })

  factory.configureSchemx({ debug: true })

  const updated = mount(Table, { props })

  try {
    await original.setProps({ rows: [{ id: 2 }] })
    expect(original.get("section").text()).toBe("自定义布局")
    expect(updated.get("section").text()).toBe("自定义布局")
    expect(factory.getSchemxTableConfig().rendererRegistry).toBe(registry)
    expect(factory.getSchemxFormConfig().debug).toBe(true)

    factory.configureSchemx()
    expect(factory.getSchemxConfig().table.adapter).toBe(adapter)
    expect(factory.getSchemxFormConfig().debug).toBeUndefined()
  } finally {
    original.unmount()
    updated.unmount()
  }
})

it("自定义布局通过组件键查询并响应当前表格的渲染器注册", async () => {
  // 由组件实例与测试共享的表格注册表。
  const tableRendererRegistry = createTableRendererRegistry()

  const factory = createSchemx({ table: { rendererRegistry: tableRendererRegistry } })

  // 布局根据列的生效键查找组件。
  const Table = createTableComponent(
    factory.createTable,
    ({ view, getRendererEntry }) => {
      // 渲染本用例的首个叶子列。
      const column = getLeafColumns(view.columns)[0]

      // 显式组件键关联当前的注册配置。
      const entry = column?.componentType && getRendererEntry(column.componentType)

      // 渲染测试表格的首行数据。
      const row = view.rows[0]

      if (!column || !row || !entry || typeof entry.component !== "function") {
        return h("div", "默认")
      }

      // 组件通过转换后的 Props 接收单元格数据。
      const props = entry.transformProps?.(column.componentProps, {
        ...column.getCell(row, 0),
        columnKey: column.key,
        row,
        rowIndex: 0,
      })

      return h("div", [h(entry.component as Component, props)])
    }
  )

  const wrapper = mount(Table as Component, {
    props: {
      schemas: [{ name: "status", label: "状态", componentType: "text" }],
      rows: [{ status: "active" }],
    },
  })

  try {
    expect(wrapper.text()).toBe("默认")

    tableRendererRegistry.register("text", {
      // label 由当前 Renderer 的 Props 转换器生成。
      component: ({ label }: { label: string }) => h("span", label),
      // text 是首行已格式化的单元格文本。
      transformProps: (_props, { text }) => ({ label: `已注册 ${text}` }),
    })
    await nextTick()
    expect(wrapper.text()).toBe("已注册 active")

    tableRendererRegistry.register("text", () => h("span", "已替换"))
    await nextTick()
    expect(wrapper.text()).toBe("已替换")
  } finally {
    wrapper.unmount()
  }
})

it("内置布局渲染注册组件并保留单元格插槽优先级", async () => {
  const tableRendererRegistry = createTableRendererRegistry()

  const factory = createSchemx({ table: { rendererRegistry: tableRendererRegistry } })

  const Table = createTableComponent(factory.createTable)

  const Badge = ({ label }: { label: string }) => h("strong", label)

  const wrapper = mount(Table as Component, {
    props: {
      schemas: [
        { name: "status", label: "状态", componentType: "text" },
        { name: "status", key: "slot", label: "插槽", componentType: "text" },
      ],
      rows: [{ status: "active" }],
    },
    slots: { "cell-slot": () => h("i", "由插槽渲染") },
  })

  try {
    expect(wrapper.findAll("td").map((cell) => cell.text())).toEqual([
      "active",
      "由插槽渲染",
    ])
    tableRendererRegistry.register("text", {
      component: Badge,
      transformProps: (_props, { text, columnKey }) => ({
        label: `${columnKey}:${text}`,
      }),
    })
    await nextTick()
    expect(wrapper.findAll("td").map((cell) => cell.text())).toEqual([
      "status:active",
      "由插槽渲染",
    ])
    expect(wrapper.find("td strong").exists()).toBe(true)
  } finally {
    wrapper.unmount()
  }
})
