import "dotenv/config";
import bcrypt from "bcryptjs";
import { systemPrisma } from "../src/lib/db/system-client";
import { withTenantContext } from "../src/lib/db/tenant-client";
import { applyApproval } from "../src/lib/orders/apply-status-change";
import { currentMonthKey, monthRange } from "../src/lib/finance/report";

/**
 * Popula um tenant de demonstracao. Rode DEPOIS de `npm run db:rls`:
 *   npm run db:seed
 *
 * Credenciais de login geradas: admin@demo.adm3d.com.br / Demo@12345
 */
async function main() {
  const passwordHash = await bcrypt.hash("Demo@12345", 12);

  const company = await systemPrisma.$transaction(async (tx) => {
    const company = await tx.company.create({
      data: {
        tradeName: "Demo Maker 3D",
        legalName: "Demo Maker Impressao 3D LTDA",
        documentType: "CNPJ",
        documentNumber: "00000000000191",
        email: "contato@demo.adm3d.com.br",
        phone: "+55 11 90000-0000",
        addressCity: "Sao Paulo",
        addressState: "SP",
        addressCountry: "BR",
        kwhPrice: "0.95", // R$/kWh
        makerHourlyRate: "35.00", // R$/hora de trabalho do maker
        defaultProfitMarginPct: "40",
        defaultTaxPct: "6",
      },
    });

    await tx.user.create({
      data: {
        companyId: company.id,
        name: "Admin Demo",
        email: "admin@demo.adm3d.com.br",
        passwordHash,
        role: "ADMIN",
      },
    });

    return company;
  });

  await withTenantContext(company.id, async (tx) => {
    const printer = await tx.printer.create({
      data: {
        companyId: company.id,
        name: "Ender-3 V2 #1",
        type: "FDM",
        powerKw: "0.35",
        acquisitionCost: "1800.00",
        estimatedLifetimeHours: 8000,
        maintenanceCostPerHour: "0.60",
      },
    });

    const filamentPla = await tx.material.create({
      data: {
        companyId: company.id,
        kind: "FDM",
        manufacturer: "Sunlu",
        colorSpec: "PLA Silk Gold",
        unit: "GRAM",
        totalQuantityPurchased: "1000",
        currentStock: "1000",
        purchasePrice: "70.00", // exemplo da especificacao: R$70 / 1000g
      },
    });

    await tx.material.create({
      data: {
        companyId: company.id,
        kind: "OTHER",
        manufacturer: "Generico",
        colorSpec: "Ima de Neodimio 8x3mm",
        unit: "UNIT",
        totalQuantityPurchased: "100",
        currentStock: "100",
        purchasePrice: "45.00",
      },
    });

    const category = await tx.productCategory.create({
      data: {
        companyId: company.id,
        name: "Decoracao",
        codePrefix: "DEC",
        lastSequence: 1,
      },
    });

    const product = await tx.product.create({
      data: {
        companyId: company.id,
        categoryId: category.id,
        sku: "DEC-001",
        name: "Vaso Geometrico Pequeno",
        description: "Vaso decorativo em PLA Silk Gold, acabamento fosco.",
        printTimeMinutes: 270, // 4h30
        postProcessingTimeMinutes: 30,
        defaultPrinterId: printer.id,
        trackFinishedStock: true,
        finishedStockQuantity: "5",
        listPrice: "65.00", // acima do custo total estimado (~R$32) com boa margem
      },
    });

    await tx.bomItem.create({
      data: {
        companyId: company.id,
        productId: product.id,
        materialId: filamentPla.id,
        quantityUsed: "150", // 150g -> custo insumo = (70/1000)*150 = R$10,50
      },
    });

    const customer = await tx.customer.create({
      data: {
        companyId: company.id,
        name: "Cliente Demonstracao",
        email: "cliente@demo.adm3d.com.br",
        phone: "+55 11 98888-0000",
      },
    });

    const order = await tx.company.update({
      where: { id: company.id },
      data: { lastOrderNumber: { increment: 1 } },
    });

    const demoOrder = await tx.order.create({
      data: {
        companyId: company.id,
        customerId: customer.id,
        orderNumber: order.lastOrderNumber,
        status: "QUOTE",
        notes: "Pedido de demonstracao gerado pelo seed.",
      },
    });

    // Quantidade (6) de proposito maior que o estoque pronto (5) -> forca o fulfillment
    // "sob encomenda" na aprovacao abaixo, gerando stock_movement de consumo de insumo (para
    // o card de Custo de Reposicao de Estoque do dashboard financeiro nao ficar zerado).
    // 6 * 150g = 900g, dentro do estoque de 1000g do filamento demo.
    const demoOrderItem = await tx.orderItem.create({
      data: {
        companyId: company.id,
        orderId: demoOrder.id,
        productId: product.id,
        quantity: 6,
        unitPrice: "65.00",
        unitCost: "32.20", // snapshot aproximado do custo total de producao no momento do pedido
        subtotal: "390.00",
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        companyId: company.id,
        orderId: demoOrder.id,
        fromStatus: null,
        toStatus: "QUOTE",
      },
    });

    // Aprova o pedido de demonstracao usando o MESMO caminho de codigo da aplicacao (nao um
    // atalho manual), para o estoque/fulfillment_source ficarem exatamente como ficariam num
    // uso real — e o dashboard financeiro (Fase 7) ja mostrar numeros do mes atual.
    await applyApproval(
      tx,
      company.id,
      demoOrder.id,
      [
        {
          id: demoOrderItem.id,
          productId: product.id,
          quantity: demoOrderItem.quantity,
          product: {
            trackFinishedStock: true,
            finishedStockQuantity: "5",
            bomItems: [{ materialId: filamentPla.id, quantityUsed: "150" }],
          },
        },
      ],
      null,
    );

    await tx.order.update({ where: { id: demoOrder.id }, data: { status: "APPROVED" } });
    await tx.orderStatusHistory.create({
      data: {
        companyId: company.id,
        orderId: demoOrder.id,
        fromStatus: "QUOTE",
        toStatus: "APPROVED",
      },
    });

    await tx.fixedExpense.create({
      data: {
        companyId: company.id,
        description: "Aluguel do atelie",
        amount: "300.00",
        month: monthRange(currentMonthKey()).start,
      },
    });
  });

  console.log("Seed concluido. Empresa demo:", company.tradeName, company.id);
  console.log("Login: admin@demo.adm3d.com.br / senha: Demo@12345");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await systemPrisma.$disconnect();
  });
