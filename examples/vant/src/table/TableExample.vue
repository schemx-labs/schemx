<script setup lang="ts">
  import { Tag as VanTag } from 'vant'

  import { SchemxTable } from '@schemx/vant'

  import { projects, projectTableSchemas } from '../../../shared/projectTable'
</script>

<template>
  <section aria-labelledby="project-table-heading">
    <h2 id="project-table-heading">项目列表</h2>

    <SchemxTable :rows="projects" :schemas="projectTableSchemas" row-key="id">
      <template #cell-status="{ row, text }">
        <VanTag :type="row.status === 'done' ? 'default' : 'success'">
          {{ text }}
        </VanTag>
      </template>
    </SchemxTable>
  </section>
</template>
